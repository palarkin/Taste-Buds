import { brandKey, normalizeName, splitVariety } from "./variety.mjs";

// Finds catalog entries whose whole product title ended up in Brand ("Aldi Summit Sudz") and suggests
// how to split them into brewing company, brand and root beer ("Aldi" / "Summit" / "Sudz").
// Used by Settings → Clean up brands, where an admin reviews every suggestion before it's applied,
// and by the list imports so new entries arrive split.

/** Store brands: the store goes in Brewing company, the next words are the brand. */
export const STORES: { name: string; re: RegExp }[] = [
  ["Aldi", /aldi/],
  ["Kroger", /kroger/],
  ["Walmart", /wal ?mart/],
  ["Target", /target/],
  ["Safeway", /safeway/],
  ["Publix", /publix/],
  ["H-E-B", /h ?e ?b/],
  ["Meijer", /meijer/],
  ["Hy-Vee", /hy ?vee/],
  ["Wegmans", /wegmans/],
  ["Trader Joe's", /trader joes/],
  ["Costco", /costco/],
  ["Lidl", /lidl/],
  ["Albertsons", /albertsons/],
  ["Food Lion", /food lion/],
  ["Giant Eagle", /giant eagle/],
  ["Stop & Shop", /stop and shop/],
  ["ShopRite", /shop ?rite/],
  ["Winn-Dixie", /winn dixie/],
  ["Save A Lot", /save a lot/],
  ["Dollar General", /dollar general/],
  ["Whole Foods", /whole foods/],
  ["Sprouts", /sprouts/],
  ["Fred Meyer", /fred meyer/],
  ["Harris Teeter", /harris teeter/],
  ["Smith's", /smiths/],
].map(([name, re]) => ({ name: name as string, re: new RegExp(`^${(re as RegExp).source}$`) }));

const COMPANY_WORD = /^(co|company|brewing|brewery|beverages?|bottling|works|inc|llc)$/i;

/** Words of a title, splitting "Aldi-Benner" but not "A-Treat" or "Hy-Vee" (short or single-letter parts stay joined). */
export function words(title: string) {
  return title
    .trim()
    .split(/\s+/)
    .flatMap((w) => {
      const parts = w.split("-");
      return parts.length > 1 && parts.every((p) => p.length >= 4) ? parts : [w];
    })
    .filter(Boolean);
}

/** The store at the start of a title, and how many words it took ("Trader Joe's ..." -> 2). */
export function storeAt(ws: string[]): { name: string; n: number } | null {
  for (let n = Math.min(3, ws.length - 1); n >= 1; n--) {
    const key = normalizeName(ws.slice(0, n).join(" "));
    const s = STORES.find((st) => st.re.test(key));
    if (s) return { name: s.name, n };
  }
  return null;
}

export type CleanupEntry = {
  id: string;
  brandId: string | null;
  brand: string;
  name: string;
  type: string;
  style: string;
  company: string | null;
  ratings: number;
};

export type Split = { company: string; brand: string; name: string; type: string; style: string };

export type CleanupGroup = { key: string; label: string; entries: (CleanupEntry & { suggested: Split })[] };

const lower = (ws: string[]) => ws.map((w) => normalizeName(w)).filter(Boolean);

/**
 * Leading words `rest` shares with a sibling (compared loosely). Outside store groups only a sibling
 * that is exactly those words counts: "Henry Weinhard's" is the brand of "Henry Weinhard's Vanilla
 * Cream", but "Big K" and "Big Red" don't make "Big" a brand.
 */
function sharedPrefix(rest: string[], others: string[][], loose: boolean) {
  const mine = lower(rest);
  let best = 0;
  for (const o of others) {
    const theirs = lower(o);
    let n = 0;
    while (n < mine.length && n < theirs.length && mine[n] === theirs[n]) n++;
    if (loose || n === theirs.length) best = Math.max(best, n);
  }
  return best;
}

/** Suggested split for one entry, given the other titles in its group. */
export function suggestSplit(e: Pick<CleanupEntry, "brand" | "name" | "type" | "style" | "company">, siblings: string[]): Split {
  const ws = words(`${e.brand} ${e.name}`);
  const store = storeAt(ws);
  const rest = store ? ws.slice(store.n) : ws;
  const sibRest = siblings.map((t) => {
    const sw = words(t);
    const st = storeAt(sw);
    return st ? sw.slice(st.n) : sw;
  });

  // The brand is the words this entry shares with a sibling ("Summit"). With none shared, a short
  // title is all brand ("Big K" once "Diet Root Beer" is set aside); otherwise its first word.
  // Company words that follow stay with the brand ("Benner Company").
  const shared = sharedPrefix(rest, sibRest, !!store);
  const bare = splitVariety({ name: rest.join(" ") });
  const bareWords = words(bare.name).filter((w) => !/^(soda|pop|drink|beverage)$/i.test(w));
  let n = shared || (bareWords.length <= 2 ? bareWords.length : 1) || 1;
  let restWords = shared ? rest : bareWords;
  if (!restWords.length) restWords = rest;
  while (n < restWords.length && COMPANY_WORD.test(restWords[n])) n++;
  const brand = restWords.slice(0, n).join(" ") || e.brand;
  const v = splitVariety({ brand, name: restWords.slice(n).join(" "), type: shared ? e.type : (e.type !== "Root Beer" ? e.type : bare.type), style: shared ? e.style : (e.style !== "Original" ? e.style : bare.style) });
  return { company: store?.name ?? e.company ?? "", brand, name: v.name, type: v.type, style: v.style };
}

const same = (a: Split, e: CleanupEntry) =>
  brandKey(a.brand) === brandKey(e.brand) && normalizeName(a.name) === normalizeName(e.name) && a.type === e.type && a.style === e.style && (a.company || null) === (e.company || null);

/**
 * Groups of entries that look like one company's or one brand's products listed as separate brands:
 * several brands starting with the same word, or any brand starting with a store name. Groups where
 * every suggestion matches what's already saved are left out.
 */
export function findCleanupGroups(entries: CleanupEntry[], dismissed: Set<string> = new Set()): CleanupGroup[] {
  const byLead = new Map<string, CleanupEntry[]>();
  for (const e of entries) {
    const ws = words(e.brand);
    const store = storeAt([...ws, ""]);
    const lead = store ? normalizeName(store.name) : normalizeName(ws[0] ?? "");
    if (!lead || lead.length < 2) continue;
    byLead.set(lead, [...(byLead.get(lead) ?? []), e]);
  }
  const out: CleanupGroup[] = [];
  for (const [key, list] of byLead) {
    if (dismissed.has(key)) continue;
    const brands = new Set(list.map((e) => e.brandId ?? brandKey(e.brand)));
    const isStore = STORES.some((s) => s.re.test(key));
    if (brands.size < 2 && !isStore) continue;
    const titles = list.map((e) => `${e.brand} ${e.name}`);
    const withSplits = list.map((e, i) => ({ ...e, suggested: suggestSplit(e, titles.filter((_, j) => j !== i)) }));
    if (withSplits.every((e) => same(e.suggested, e))) continue;
    const label = isStore ? STORES.find((s) => s.re.test(key))!.name : words(list[0].brand)[0];
    out.push({ key, label, entries: withSplits.sort((a, b) => `${a.brand} ${a.name}`.localeCompare(`${b.brand} ${b.name}`)) });
  }
  // Store brands first (the clearest cases), then the biggest groups.
  return out.sort((a, b) => Number(STORES.some((s) => s.re.test(b.key))) - Number(STORES.some((s) => s.re.test(a.key))) || b.entries.length - a.entries.length || a.label.localeCompare(b.label));
}
