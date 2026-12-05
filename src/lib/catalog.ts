import "server-only";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { brandKey, catalogKey, displayName, slugify } from "@/lib/normalize";
import { splitVariety } from "@/lib/variety.mjs";
import { suggestBrewingCompany } from "@/lib/brewing-companies";

const opt = z.string().trim().max(120).optional().transform((v) => v || null);

/** A catalog entry as a person enters it. Name, type and style go through splitVariety() before saving. */
export const rootBeerInput = z.object({
  brand: z.string().trim().min(1, "Brand is required").max(80),
  name: z.string().trim().max(80).optional().transform((v) => v || ""),
  type: opt,
  style: opt,
  sweetener: opt,
  origin: opt,
  description: z.string().trim().max(2000).optional().transform((v) => v || null),
});

type Executor = Pick<typeof db, "select" | "insert" | "update">;

export async function uniqueSlug(base: string, excludeId?: string, exec: Pick<typeof db, "select"> = db) {
  const root = slugify(base) || "root-beer";
  let slug = root;
  for (let i = 2; ; i++) {
    const [hit] = await exec.select({ id: schema.rootBeers.id }).from(schema.rootBeers).where(eq(schema.rootBeers.slug, slug));
    if (!hit || hit.id === excludeId) return slug;
    slug = `${root}-${i}`;
  }
}

/** The brand row for a spelling, created on first use. Returns the brand's own spelling ("AJ Stephans" for "A.J. Stephan's"). */
export async function ensureBrand(brand: string, exec: Executor = db, brewingCompany?: string | null) {
  const name = brand.trim().slice(0, 80);
  const key = brandKey(name) || name.toLowerCase();
  const [hit] = await exec.select().from(schema.brands).where(eq(schema.brands.key, key));
  if (hit) {
    if (brewingCompany && !hit.brewingCompany) await exec.update(schema.brands).set({ brewingCompany }).where(eq(schema.brands.id, hit.id));
    return hit;
  }
  const [row] = await exec
    .insert(schema.brands)
    .values({ key, name, brewingCompany: brewingCompany || null })
    .onConflictDoUpdate({ target: schema.brands.key, set: { key } }) // raced with another insert: return that row
    .returning();
  return row;
}

/** How an incoming root beer will be named and keyed, using the brand's saved spelling. Creates nothing. */
export async function lookupKey(input: { brand: string; name?: string | null; type?: string | null; style?: string | null; hint?: string | null }) {
  const spelled = input.brand.trim().slice(0, 80);
  const [hit] = await db.select({ name: schema.brands.name }).from(schema.brands).where(eq(schema.brands.key, brandKey(spelled) || spelled.toLowerCase()));
  const brand = hit?.name ?? spelled;
  const v = splitVariety({ brand, name: input.name, hint: input.hint, type: input.type, style: input.style });
  const parts = { brand, ...v };
  return { ...parts, key: catalogKey(parts), label: displayName(parts) };
}

/** Brand + split name/type/style + key, ready to insert or update a catalog row. */
export async function catalogFields(input: { brand: string; name?: string | null; type?: string | null; style?: string | null; hint?: string | null }, exec: Executor = db) {
  const brand = await ensureBrand(input.brand, exec);
  const v = splitVariety({ brand: brand.name, name: input.name, hint: input.hint, type: input.type, style: input.style });
  const parts = { brand: brand.name, ...v };
  return { brandId: brand.id, ...parts, searchKey: catalogKey(parts), label: displayName(parts) };
}

export async function insertRootBeer(input: z.infer<typeof rootBeerInput>, userId: string, exec: Executor = db) {
  const { label, ...fields } = await catalogFields(input, exec);
  const [rb] = await exec
    .insert(schema.rootBeers)
    .values({ ...fields, sweetener: input.sweetener, origin: input.origin, description: input.description, slug: await uniqueSlug(label, undefined, exec), createdBy: userId })
    .returning();
  return rb;
}

/** Best guess at a brand's brewing company: what the club recorded for that brand, else the built-in list. */
export async function brewingCompanyForBrand(brand: string) {
  const recorded = await db.select({ brand: schema.brands.name, maker: schema.brands.brewingCompany }).from(schema.brands);
  return suggestBrewingCompany(
    brand,
    recorded.filter((r): r is { brand: string; maker: string } => !!r.maker),
  );
}
