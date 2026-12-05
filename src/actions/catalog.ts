"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { assertUser } from "@/lib/session";
import { searchCatalog } from "@/lib/queries";
import { brewingCompanyForBrand, catalogFields, ensureBrand, insertRootBeer, lookupKey, rootBeerInput } from "@/lib/catalog";
import { linkBarcode } from "@/lib/catalog-import";
import { mergeRootBeerInto } from "@/lib/duplicates";

export async function searchRootBeers(q: string) {
  await assertUser();
  return searchCatalog(q, 8);
}

/** Suggested brewing company for a brand someone is typing into the "new root beer" form. */
export async function suggestBrewingCompanyFor(brand: string) {
  await assertUser();
  return brewingCompanyForBrand(brand.slice(0, 80));
}

/**
 * The brewing company to show for a picked root beer: the one saved on its brand, else a suggestion.
 * `canEdit` is false when one is saved and the member isn't an admin (only admins change catalog details).
 */
export async function brewingCompanyForRootBeer(id: string) {
  const user = await assertUser();
  const [rb] = await db
    .select({ brand: schema.rootBeers.brand, company: schema.brands.brewingCompany })
    .from(schema.rootBeers)
    .leftJoin(schema.brands, eq(schema.brands.id, schema.rootBeers.brandId))
    .where(eq(schema.rootBeers.id, id));
  if (!rb) return { value: null, saved: false, canEdit: false };
  if (rb.company) return { value: rb.company, saved: true, canEdit: user.isAdmin };
  return { value: await brewingCompanyForBrand(rb.brand), saved: false, canEdit: true };
}

export async function createRootBeer(input: z.input<typeof rootBeerInput> & { barcode?: string | null; brewingCompany?: string | null }) {
  const user = await assertUser();
  const { barcode, brewingCompany, ...fields } = input;
  const parsed = rootBeerInput.safeParse(fields);
  if (!parsed.success) return { error: parsed.error.issues[0].message } as const;
  // The same brand + root beer + type + style may already be there under another spelling.
  const { key } = await lookupKey(parsed.data);
  const [existing] = await db.select().from(schema.rootBeers).where(eq(schema.rootBeers.searchKey, key));
  const rb = existing ?? (await insertRootBeer(parsed.data, user.id));
  // Members fill a brand's blank brewing company; changing a saved one is an admin's job.
  const company = brewingCompany?.trim().slice(0, 120);
  if (company) await ensureBrand(rb.brand, db, company);
  if (barcode) await linkBarcode(barcode, rb.id, user.id);
  revalidatePath("/directory");
  return { rootBeer: { id: rb.id, slug: rb.slug, brand: rb.brand, name: rb.name, type: rb.type, style: rb.style } } as const;
}

export async function updateRootBeer(id: string, _: unknown, formData: FormData) {
  const user = await assertUser();
  if (!user.isAdmin) return { error: "Only admins can edit catalog details." };
  const parsed = rootBeerInput.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const f = await catalogFields(parsed.data);
  const fields = { brandId: f.brandId, brand: f.brand, name: f.name, type: f.type, style: f.style, searchKey: f.searchKey };
  const [clash] = await db.select({ id: schema.rootBeers.id }).from(schema.rootBeers).where(eq(schema.rootBeers.searchKey, fields.searchKey));
  if (clash && clash.id !== id) return { error: "Another catalog entry already has that brand, root beer, type and style. Merge them instead (below)." };
  await db
    .update(schema.rootBeers)
    .set({
      ...fields,
      sweetener: parsed.data.sweetener,
      origin: parsed.data.origin,
      description: parsed.data.description,
      discontinued: formData.get("discontinued") === "on",
    })
    .where(eq(schema.rootBeers.id, id));
  // The brewing company belongs to the brand, so this changes it for all of the brand's root beers.
  const company = String(formData.get("brewingCompany") ?? "").trim().slice(0, 120) || null;
  await db.update(schema.brands).set({ brewingCompany: company }).where(eq(schema.brands.id, fields.brandId));
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Merge `fromId` into `intoId`: re-point everything (see lib/duplicates for how ratings are combined). */
export async function mergeRootBeers(fromId: string, intoId: string) {
  const user = await assertUser();
  if (!user.isAdmin) return { error: "Only admins can merge catalog entries." };
  if (fromId === intoId) return { error: "Pick two different root beers" };
  try {
    const { slug } = await mergeRootBeerInto(fromId, intoId, user.id);
    revalidatePath("/", "layout");
    return { ok: true, slug };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

/** Admin only: remove a wrong photo. The entry is locked so syncs won't add a photo again. */
export async function removeRootBeerPhoto(id: string) {
  const user = await assertUser();
  if (!user.isAdmin) return { error: "Only admins can change catalog photos." };
  await db
    .update(schema.rootBeers)
    .set({ imageUrl: null, imageSource: null, imageProductTitle: null, imageSourceUrl: null, imageLocked: true })
    .where(eq(schema.rootBeers.id, id));
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Admin only: let syncs add a photo again after one was removed. */
export async function unlockRootBeerPhoto(id: string) {
  const user = await assertUser();
  if (!user.isAdmin) return { error: "Only admins can change catalog photos." };
  await db.update(schema.rootBeers).set({ imageLocked: false }).where(eq(schema.rootBeers.id, id));
  revalidatePath("/", "layout");
  return { ok: true };
}
