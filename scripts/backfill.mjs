// Converts catalog rows saved before brands and varieties existed (brand_id IS NULL):
//   - "A-Treat" / "Diet Birch Beer" / style "Diet"  ->  brand A-Treat, root beer "", Birch Beer, Diet
//   - one brands row per brand, named by its most common spelling, with the brewing company members
//     had entered on its root beers
//   - search keys rebuilt from the new parts, so imports keep matching
// Safe to run on every build and start: it only touches rows that haven't been converted.
// Uses the same rules as the app (src/lib/variety.mjs).
import { STYLES, TYPES, brandKey, catalogKey, splitVariety, tidyStyle, tidyType } from "../src/lib/variety.mjs";

function mostCommon(values, tieBreak) {
  const counts = new Map();
  for (const v of values) if (v) counts.set(v, (counts.get(v) ?? 0) + 1);
  let best = null;
  for (const [v, n] of counts) {
    const bn = best === null ? -1 : counts.get(best);
    if (n > bn || (n === bn && tieBreak(v, best) < 0)) best = v;
  }
  return best;
}
const shorterFirst = (a, b) => a.length - b.length || a.localeCompare(b);

/** @param {{ query: (text: string, values?: unknown[]) => Promise<{ rows: any[] }> }} pool */
export async function backfillVarieties(pool) {
  const { rows } = await pool.query(`SELECT id, brand, name, style, maker FROM root_beers WHERE brand_id IS NULL`);
  if (!rows.length) return null;

  const client = typeof pool.connect === "function" ? await pool.connect() : pool;
  try {
    await client.query("BEGIN");
    const existing = new Map((await client.query(`SELECT id, key, name, brewing_company FROM brands`)).rows.map((b) => [b.key, b]));

    const byKey = new Map();
    for (const r of rows) {
      const key = brandKey(r.brand) || r.brand.trim().toLowerCase();
      const g = byKey.get(key) ?? [];
      g.push(r);
      byKey.set(key, g);
    }

    let brandsCreated = 0;
    for (const [key, group] of byKey) {
      const company = mostCommon(group.map((r) => r.maker?.trim()), shorterFirst);
      let b = existing.get(key);
      if (!b) {
        const name = mostCommon(group.map((r) => r.brand.trim()), shorterFirst);
        b = (
          await client.query(`INSERT INTO brands (key, name, brewing_company) VALUES ($1, $2, $3) RETURNING id, key, name, brewing_company`, [key, name, company])
        ).rows[0];
        existing.set(key, b);
        brandsCreated++;
      } else if (!b.brewing_company && company) {
        await client.query(`UPDATE brands SET brewing_company = $2 WHERE id = $1`, [b.id, company]);
        b.brewing_company = company;
      }
      for (const r of group) {
        const v = splitVariety({ brand: b.name, name: r.name, hint: r.style });
        await client.query(`UPDATE root_beers SET brand_id = $2, brand = $3, name = $4, type = $5, style = $6, search_key = $7 WHERE id = $1`, [
          r.id,
          b.id,
          b.name,
          v.name,
          v.type,
          v.style,
          catalogKey({ brand: b.name, ...v }),
        ]);
      }
    }

    // Entries that now have the same brand + root beer + type + style. Left for an admin to merge
    // (Settings → Duplicates), since each may carry its own ratings and photos.
    const dupes = (await client.query(`SELECT count(*)::int AS n FROM (SELECT search_key FROM root_beers GROUP BY search_key HAVING count(*) > 1) d`)).rows[0].n;
    const summary = { rootBeers: rows.length, brandsCreated, duplicateNames: dupes };
    await client.query(
      `INSERT INTO data_migrations (id, summary) VALUES ('brands-and-varieties', $1) ON CONFLICT (id) DO UPDATE SET summary = excluded.summary, done_at = now()`,
      [JSON.stringify(summary)],
    );
    await client.query("COMMIT");
    return summary;
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    if (client !== pool) client.release();
  }
}

/**
 * Type and Style are fixed lists. Moves any value that isn't on them to its choice ("Zero/Sugar Free"
 * -> Zero Sugar, "Caffeine Free" -> Other) and rebuilds those rows' search keys. Safe to run every time.
 * @param {{ query: (text: string, values?: unknown[]) => Promise<{ rows: any[] }> }} pool
 */
export async function tidyChoices(pool) {
  const { rows } = await pool.query(`SELECT id, brand, name, type, style FROM root_beers WHERE NOT (type = ANY($1)) OR NOT (style = ANY($2))`, [TYPES, STYLES]);
  for (const r of rows) {
    const parts = { brand: r.brand, name: r.name, type: tidyType(r.type), style: tidyStyle(r.style) };
    await pool.query(`UPDATE root_beers SET type = $2, style = $3, search_key = $4 WHERE id = $1`, [r.id, parts.type, parts.style, catalogKey(parts)]);
  }
  return rows.length;
}
