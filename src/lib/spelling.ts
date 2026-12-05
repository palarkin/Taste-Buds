import { brandKey, normalizeName } from "./variety.mjs";

// Spots names in an import that are probably another spelling of a name we already have
// ("Baumiester" -> "Baumeister", "Bunderburg" -> "Bundaberg") and suggests the closest one.
// Used for brands and brewing companies. Spellings that already share a key ("A.J. Stephan's" /
// "AJ Stephans") are merged automatically elsewhere, so they never show up here.

export type SpellingSuggestion = {
  from: string;
  to: string;
  /** Rows in the file using `from`. */
  count: number;
  /** `to` is already in the catalog (rather than another spelling in the same file). */
  inCatalog: boolean;
  /** A near-identical spelling, picked by default. Otherwise only offered ("Dang" vs "Dang That's Good"). */
  likely: boolean;
};

export type NameCount = { name: string; count: number };

/** brandKey() works for companies too: it drops Co, Company, Inc, Beverages, Brewing… */
export const nameKey = (s: string) => brandKey(s) || normalizeName(s).replace(/\s+/g, "");

/** Edit distance with swapped neighbours counting as one edit ("ie" <-> "ei"). */
export function editDistance(a: string, b: string) {
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

/** How alike two names are, 0–1, and whether it's a typo-level difference. Null when unrelated. */
export function closeness(a: string, b: string): { score: number; likely: boolean } | null {
  const ka = nameKey(a);
  const kb = nameKey(b);
  if (!ka || !kb || ka === kb) return null;
  const short = Math.min(ka.length, kb.length);
  const dist = editDistance(ka, kb);
  const score = 1 - dist / Math.max(ka.length, kb.length);
  // Typos: 1 edit in a name of 5+ letters, 2 in 8+, 3 in 12+.
  const allowed = short >= 12 ? 3 : short >= 8 ? 2 : short >= 5 ? 1 : 0;
  if (dist <= allowed) return { score, likely: true };
  // Further off but same start and mostly the same letters ("Bunderburg" / "Bundaberg"): worth asking.
  if (short >= 8 && score >= 0.7 && ka.slice(0, 3) === kb.slice(0, 3)) return { score, likely: false };
  // One name is the other plus extra words: "Dang" / "Dang That's Good". Worth asking, not assuming.
  const wa = normalizeName(a).split(" ");
  const wb = normalizeName(b).split(" ");
  const [ws, wl] = wa.length <= wb.length ? [wa, wb] : [wb, wa];
  if (ws.join("").length >= 4 && ws.length < wl.length && ws.every((w, i) => wl[i] === w)) return { score: 0.5, likely: false };
  return null;
}

/**
 * For each name in the file that isn't in the catalog, the closest catalog name; failing that, the
 * closest other spelling in the same file (the one used most wins, then the shorter).
 */
export function suggestSpellings(fileNames: NameCount[], catalogNames: string[]): SpellingSuggestion[] {
  const catalogKeys = new Set(catalogNames.map(nameKey));
  const out: SpellingSuggestion[] = [];
  const unknown = fileNames.filter((n) => n.name.trim() && !catalogKeys.has(nameKey(n.name)));

  const best = (name: string, pool: string[]) => {
    let top: { to: string; score: number; likely: boolean } | null = null;
    for (const c of pool) {
      const m = closeness(name, c);
      if (m && (!top || Number(m.likely) - Number(top.likely) > 0 || (m.likely === top.likely && m.score > top.score))) top = { to: c, ...m };
    }
    return top;
  };

  const leftover: NameCount[] = [];
  for (const n of unknown) {
    const hit = best(n.name, catalogNames);
    if (hit) out.push({ from: n.name, to: hit.to, count: n.count, inCatalog: true, likely: hit.likely });
    else leftover.push(n);
  }

  // Spellings within the file: from the most-used down, each name either points at a spelling
  // already kept or is kept itself. So nothing points at a name that is itself being changed.
  const rank = (a: NameCount, b: NameCount) => b.count - a.count || a.name.length - b.name.length || a.name.localeCompare(b.name);
  const kept: string[] = [];
  for (const n of [...leftover].sort(rank)) {
    const hit = best(n.name, kept);
    if (hit) out.push({ from: n.name, to: hit.to, count: n.count, inCatalog: false, likely: hit.likely });
    else kept.push(n.name);
  }
  return out.sort((a, b) => Number(b.likely) - Number(a.likely) || a.from.localeCompare(b.from));
}
