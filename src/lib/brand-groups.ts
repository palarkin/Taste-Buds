import { brandKey, variantLabel } from "./variety.mjs";

// Groups catalog rows by brand for the Directory: a brand with several root beers becomes one
// expandable row, a brand with one stays a plain row. Rows are named within their brand by
// variantLabel ("Floats Vanilla Howler · Diet", "Birch Beer", "Original").

export { brandKey };

type Row = { brand: string; brand_id?: string | null; name: string; type: string; style: string };

export type BrandItem<T> = { kind: "single"; row: T } | { kind: "brand"; key: string; brand: string; rows: T[] };

/**
 * Turn already-sorted rows into Directory items. Groups keep the rows' order (so a group sits where
 * its best-sorted root beer would) and list variations in that same order; with `byName`, variations
 * are listed A–Z instead, the brand's Original first.
 */
export function groupByBrand<T extends Row>(rows: T[], { byName = false } = {}): BrandItem<T>[] {
  const groups = new Map<string, T[]>();
  const order: string[] = [];
  for (const r of rows) {
    const key = r.brand_id ?? (brandKey(r.brand) || r.brand);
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

function compareVariations(a: Row, b: Row) {
  const la = variantLabel(a);
  const lb = variantLabel(b);
  if (la === lb) return 0;
  if (la === "Original") return -1;
  if (lb === "Original") return 1;
  return la.localeCompare(lb);
}
