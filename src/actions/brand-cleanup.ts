"use server";

import { revalidatePath } from "next/cache";
import { and, eq, ne, notExists, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { assertAdmin } from "@/lib/session";
import { catalogFields } from "@/lib/catalog";
import { mergeRootBeerInto } from "@/lib/duplicates";
import { findCleanupGroups, type CleanupEntry, type CleanupGroup } from "@/lib/brand-cleanup";

// Settings → Clean up brands.

/** Every catalog entry with its brand's company and rating count, grouped into cleanup suggestions. */
export async function loadCleanup(): Promise<{
  groups: CleanupGroup[];
  brands: { key: string; name: string; company: string | null }[];
  keys: Record<string, { id: string; label: string }>;
}> {
  await assertAdmin();
  const rows = await db.execute<CleanupEntry & { search_key: string }>(sql`
    SELECT rb.id, rb.brand_id AS "brandId", rb.brand, rb.name, rb.type, rb.style, rb.search_key,
           b.brewing_company AS company,
           (SELECT count(*)::int FROM tastings t WHERE t.root_beer_id = rb.id) AS ratings
    FROM root_beers rb LEFT JOIN brands b ON b.id = rb.brand_id`);
  const dismissed = new Set((await db.select({ key: schema.brandCleanupDismissals.key }).from(schema.brandCleanupDismissals)).map((d) => d.key));
  const brands = await db.select({ key: schema.brands.key, name: schema.brands.name, company: schema.brands.brewingCompany }).from(schema.brands);
  const keys: Record<string, { id: string; label: string }> = {};
  for (const r of rows.rows) keys[r.search_key] = { id: r.id, label: [r.brand, r.name].filter(Boolean).join(" ") };
  return { groups: findCleanupGroups(rows.rows, dismissed), brands, keys };
}

const change = z.object({
  id: z.uuid(),
  company: z.string().trim().max(120),
  brand: z.string().trim().min(1, "Every row needs a brand").max(80),
  name: z.string().trim().max(80),
  type: z.string().trim().max(40),
  style: z.string().trim().max(40),
});

/**
 * Move each entry to its new brand, root beer, type and style. An entry that ends up the same as one
 * already in the catalog is merged into it (ratings, photos and links move over). The old name keeps
 * pointing at the entry, so list syncs don't add it back.
 */
export async function applyCleanup(input: z.input<typeof change>[]) {
  const user = await assertAdmin();
  const parsed = z.array(change).max(500).safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  let moved = 0, merged = 0;
  const errors: string[] = [];
  for (const c of parsed.data) {
    try {
      const [rb] = await db.select().from(schema.rootBeers).where(eq(schema.rootBeers.id, c.id));
      if (!rb) continue; // merged away by an earlier row
      const f = await catalogFields({ brand: c.brand, name: c.name, type: c.type, style: c.style });
      const fields = { brandId: f.brandId, brand: f.brand, name: f.name, type: f.type, style: f.style, searchKey: f.searchKey };
      if (c.company) await db.update(schema.brands).set({ brewingCompany: c.company }).where(eq(schema.brands.id, fields.brandId));
      const [twin] = await db
        .select({ id: schema.rootBeers.id })
        .from(schema.rootBeers)
        .where(and(eq(schema.rootBeers.searchKey, fields.searchKey), ne(schema.rootBeers.id, rb.id)));
      if (twin) {
        await mergeRootBeerInto(rb.id, twin.id, user.id);
        merged++;
        continue;
      }
      await db.update(schema.rootBeers).set(fields).where(eq(schema.rootBeers.id, rb.id));
      if (rb.searchKey !== fields.searchKey) {
        await db
          .insert(schema.rootBeerAliases)
          .values({ searchKey: rb.searchKey, rootBeerId: rb.id, mergedBy: user.id })
          .onConflictDoUpdate({ target: schema.rootBeerAliases.searchKey, set: { rootBeerId: rb.id } });
      }
      moved++;
    } catch (e) {
      errors.push((e as Error).message);
    }
  }
  // Brands nothing points at any more ("Aldi Summit Sudz").
  await db.delete(schema.brands).where(notExists(db.select({ x: sql`1` }).from(schema.rootBeers).where(eq(schema.rootBeers.brandId, schema.brands.id))));
  revalidatePath("/", "layout");
  return { moved, merged, error: errors[0] };
}

export async function dismissCleanup(key: string) {
  const user = await assertAdmin();
  await db.insert(schema.brandCleanupDismissals).values({ key: key.slice(0, 80), dismissedBy: user.id }).onConflictDoNothing();
  revalidatePath("/settings/brands");
  return { ok: true };
}
