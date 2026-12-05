import { normalizeName } from "./normalize";

// Who makes well-known root beer brands. Used only to suggest a brewing company when the club
// hasn't recorded one for that brand yet; whatever members save in the catalog always wins.
// Keys are brand names as people type them; they're matched after normalizeName(), so
// "A&W", "A & W" and "a and w" all hit the same entry. Add a line here to teach it a new brand.
const KNOWN: Record<string, string> = {
  "A&W": "Keurig Dr Pepper",
  "IBC": "Keurig Dr Pepper",
  "Stewart's": "Keurig Dr Pepper",
  "Barq's": "The Coca-Cola Company",
  "Mug": "PepsiCo",
  "Dad's": "Dad's Root Beer Company",
  "Sprecher": "Sprecher Brewing Company",
  "Abita": "Abita Brewing Company",
  "Bundaberg": "Bundaberg Brewed Drinks",
  "Boylan": "Boylan Bottling Company",
  "Hank's": "Hank's Gourmet Beverages",
  "Saranac": "Matt Brewing Company",
  "Sioux City": "White Rock Beverages",
  "Faygo": "Faygo Beverages",
  "Captain Eli's": "Shipyard Brewing Company",
  "Goose Island": "Goose Island Beer Company",
  "Fitz's": "Fitz's Bottling Company",
  "Zevia": "Zevia",
  "Olipop": "Olipop",
};

const BY_KEY = new Map(Object.entries(KNOWN).map(([brand, company]) => [normalizeName(brand), company]));

/** The built-in brewing company for a brand, or null when it isn't one we know. */
export function knownBrewingCompany(brand: string): string | null {
  const key = normalizeName(brand);
  return (key && BY_KEY.get(key)) || null;
}

/**
 * Pick a brewing company for a brand: the one the club recorded most often for that brand
 * (ties go to the first seen), else the built-in list. `recorded` is every catalog row with a
 * brewing company; brands are compared after normalizeName().
 */
export function suggestBrewingCompany(brand: string, recorded: { brand: string; maker: string }[]): string | null {
  const key = normalizeName(brand);
  if (!key) return null;
  const counts = new Map<string, number>();
  for (const r of recorded) {
    if (normalizeName(r.brand) !== key) continue;
    const m = r.maker.trim();
    if (m) counts.set(m, (counts.get(m) ?? 0) + 1);
  }
  let best: string | null = null;
  for (const [m, n] of counts) if (best === null || n > counts.get(best)!) best = m;
  return best ?? knownBrewingCompany(brand);
}
