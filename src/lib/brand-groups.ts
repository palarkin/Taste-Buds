import { normalizeName } from "./normalize";

// Groups catalog rows by brand for the Directory: a brand with several root beers becomes one
// expandable row, a brand with one stays a plain row.

// Company-style words that don't change which brand it is ("Adirondack Beverages" = "Adirondack").
const COMPANY_WORDS = /\b(co|company|brewing|brewery|breweries|beverages?|bottling|works|drinks|inc|ltd|llc)\b/g;

/** Key two brand spellings share: "A.J. Stephan's" and "AJ Stephans Co" both give "ajstephans". */
export function brandKey(brand: string): string {
  const base = normalizeName(brand);
  const stripped = base.replace(COMPANY_WORDS, " ").trim();
  return (stripped || base).replace(/\s+/g, "");
}

/** What a root beer is called inside its brand's group: its variety, or "Original" for the plain one. */
export function variationLabel(rb: { name: string }): string {
  const name = rb.name.trim();
  return !name || /^root ?beer$/i.test(name) ? "Original" : name;
}

export type BrandItem<T> = { kind: "single"; row: T } | { kind: "brand"; key: string; brand: string; rows: T[] };

/**
 * Turn already-sorted rows into Directory items. Groups keep the rows' order (so a group sits where
 * its best-sorted root beer would) and list variations in that same order. The group's title is the
 * shortest spelling of the brand among its rows ("Adirondack" over "Adirondack Beverages").
 * With `byName`, variations are listed A–Z by their label instead, with Original first.
 */
export function groupByBrand<T extends { brand: string; name: string }>(rows: T[], { byName = false } = {}): BrandItem<T>[] {
  const groups = new Map<string, T[]>();
  const order: string[] = [];
  for (const r of rows) {
    const key = brandKey(r.brand) || r.brand;
    const g = groups.get(key);
    if (g) g.push(r);
    else {
      groups.set(key, [r]);
      order.push(key);
    }
  }
  return order.map((key) => {
    const g = groups.get(key)!;
    if (g.length === 1) return { kind: "single", row: g[0] };
    if (byName) g.sort(compareVariations);
    const brand = g.map((r) => r.brand.trim()).reduce((a, b) => (b.length < a.length || (b.length === a.length && b < a) ? b : a));
    return { kind: "brand", key, brand, rows: g };
  });
}

function compareVariations(a: { name: string }, b: { name: string }) {
  const la = variationLabel(a);
  const lb = variationLabel(b);
  if (la === lb) return 0;
  if (la === "Original") return -1;
  if (lb === "Original") return 1;
  return la.localeCompare(lb);
}
