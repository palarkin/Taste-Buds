// Shared by catalog search, duplicate detection and spreadsheet import.
// Naming rules live in variety.mjs (plain JS so the migration script can use them too).

export { normalizeName, displayName, catalogKey, legacyKey, variantLabel, brandKey } from "./variety.mjs";
export type { VarietyParts } from "./variety.mjs";

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/&/g, "and")
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}
