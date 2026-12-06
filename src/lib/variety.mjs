// How a root beer is named, in one place. Plain JavaScript (not TypeScript) so the build's
// migration script (scripts/migrate.mjs) converts old catalog rows with exactly the same rules
// that logging, barcode scans and imports use.
//
// The catalog is:  Brewing company (on the brand)  >  Brand  >  Root beer + Type + Style
//   Brand      "Mug"
//   Root beer  the product line: "" for the brand's flagship, else e.g. "Floats Vanilla Howler"
//   Type       one of TYPES (Root Beer, Birch Beer, Sarsaparilla…, or Other)
//   Style      one of STYLES (Original, Diet, Zero Sugar…, or Other)
// Each Root beer + Type + Style combination is its own entry that members rate.
// Names skip the defaults: "Mug", "Mug Diet", "Mug Floats Vanilla Howler · Diet", "A-Treat Birch Beer".

export const DEFAULT_TYPE = "Root Beer";
export const OTHER = "Other";
/** The fixed choices. Anything else (a sheet's "Seltzer") becomes Other. */
export const TYPES = ["Root Beer", "Birch Beer", "Sarsaparilla", "Spruce Beer", "Ginger Beer", OTHER];
export const DEFAULT_STYLE = "Original";
export const STYLES = ["Original", "Diet", "Zero Sugar", "Sugar Free", "Low Sugar", "Probiotic", "Prebiotic", OTHER];

const FILLER = /\b(root\s*beer|rootbeer|soda|pop|craft|old\s*fashioned|the)\b/g;

/** "A & W Root Beer!" -> "a and w". Used for search keys and matching. */
export function normalizeName(input) {
  return String(input ?? "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/&/g, " and ")
    .replace(/['’]/g, "")
    .replace(FILLER, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

// Company-style words that don't change which brand it is ("Adirondack Beverages" = "Adirondack").
const COMPANY_WORDS = /\b(co|company|brewing|brewery|breweries|beverages?|bottling|works|drinks|inc|ltd|llc)\b/g;

/** Key two spellings of one brand share: "A.J. Stephan's" and "AJ Stephans Co" both give "ajstephans". */
export function brandKey(brand) {
  const base = normalizeName(brand);
  const stripped = base.replace(COMPANY_WORDS, " ").trim();
  return (stripped || base).replace(/\s+/g, "");
}

const TYPE_RULES = [
  { type: "Birch Beer", re: /\bbirch(\s*beer)?\b/i },
  { type: "Sarsaparilla", re: /\b(sarsaparilla|sasparilla|sarsparilla|sarsaparila|sassparilla|sasparella)\b/i },
  { type: "Spruce Beer", re: /\bspruce(\s*beer)?\b/i },
];

const STYLE_RULES = [
  { style: "Zero Sugar", re: /\bzero(\s*sugar)?\b/i },
  { style: "Sugar Free", re: /\b(sugar[\s-]*free|no\s*sugar)\b/i },
  { style: "Diet", re: /\bdiet\b/i },
  { style: "Low Sugar", re: /\b(low|less|reduced)[\s-]*sugar\b/i },
  { style: "Prebiotic", re: /\bprebiotic\b/i },
  { style: "Probiotic", re: /\bprobiotic\b/i },
];

/** The choice a typed type or style means ("diet" -> "Diet", "Zero/Sugar Free" -> "Zero Sugar"); anything else is Other. */
export function tidyType(value) {
  const v = String(value ?? "").trim();
  if (!v) return DEFAULT_TYPE;
  if (/^(root\s*beer|rootbeer|regular|original)$/i.test(v)) return DEFAULT_TYPE;
  // Ginger is only matched here, in a Type field, so "Ginger" in a root beer's name stays in its name.
  if (/^ginger(\s*beer)?$/i.test(v)) return "Ginger Beer";
  return (
    TYPES.find((t) => t.toLowerCase() === v.toLowerCase()) ??
    TYPE_RULES.find((r) => r.re.test(v))?.type ??
    OTHER
  );
}

export function tidyStyle(value) {
  const v = String(value ?? "").trim().replace(/\s+/g, " ");
  if (!v || /^(original|regular|classic|normal)$/i.test(v)) return DEFAULT_STYLE;
  if (/^(pro|pre)biotic/i.test(v)) return /^pro/i.test(v) ? "Probiotic" : "Prebiotic";
  return STYLES.find((s) => s.toLowerCase() === v.toLowerCase()) ?? STYLE_RULES.find((r) => r.re.test(v))?.style ?? OTHER;
}

/**
 * Split a product name into root beer, type and style:
 *   "Diet Root Beer"                -> "",              Root Beer,    Diet
 *   "Floats Vanilla Howler"         -> "Floats Vanilla Howler", Root Beer, Original
 *   "Waist Watcher Diet Root Beer"  -> "Waist Watcher", Root Beer,    Diet
 *   "Diet Birch Beer"               -> "",              Birch Beer,   Diet
 *   "Olde Style Sarsaparilla"       -> "Olde Style",    Sarsaparilla, Original
 * `hint` is an older free-text style/category ("Diet", "Birch beer", "Craft"…): it can set the type
 * or style when the name doesn't, and is otherwise ignored. Explicit `type`/`style` always win.
 */
export function splitVariety({ brand = "", name = "", hint = null, type = null, style = null }) {
  let text = ` ${String(name ?? "")} `;
  let foundType = null;
  for (const r of TYPE_RULES) {
    if (r.re.test(text)) {
      foundType ??= r.type;
      text = text.replace(new RegExp(r.re.source, "gi"), " ");
    }
  }
  text = text.replace(/\broot\s*beers?\b|\brootbeers?\b/gi, " ");
  let foundStyle = null;
  for (const r of STYLE_RULES) {
    if (r.re.test(text)) {
      foundStyle ??= r.style;
      text = text.replace(new RegExp(r.re.source, "gi"), " ");
    }
  }
  const h = String(hint ?? "");
  foundType ??= TYPE_RULES.find((r) => r.re.test(h))?.type ?? null;
  foundStyle ??= STYLE_RULES.find((r) => r.re.test(h))?.style ?? null;

  let rest = text
    .replace(/\s+/g, " ")
    .replace(/^[\s\-–—,·/&:+]+|[\s\-–—,·/&:+]+$/g, "")
    .trim();
  // Words that only mean "the normal one" or "a drink".
  if (/^(original|regular|soda|pop|drink|beverage|flavou?r(ed)?|soft drink|soda pop)$/i.test(rest)) rest = "";
  if (rest && brand && normalizeName(rest) === normalizeName(brand)) rest = "";
  return {
    name: rest.slice(0, 80),
    // A chosen type/style wins, except the default a dropdown starts on: "Diet Root Beer" typed with
    // Style left on Original is still Diet.
    type: pick(type && tidyType(type), foundType, DEFAULT_TYPE),
    style: pick(style && tidyStyle(style), foundStyle, DEFAULT_STYLE),
  };
}

function pick(chosen, found, fallback) {
  if (chosen && chosen !== fallback) return chosen;
  return found ?? fallback;
}

/** What a root beer is called within its brand: "Floats Vanilla Howler · Diet", "Birch Beer", "Diet", or "Original". */
export function variantLabel(rb) {
  const type = rb.type && rb.type !== DEFAULT_TYPE ? rb.type : "";
  const style = rb.style && rb.style !== DEFAULT_STYLE ? rb.style : "";
  const base = [String(rb.name ?? "").trim(), type].filter(Boolean).join(" ");
  if (base && style) return `${base} · ${style}`;
  return base || style || "Original";
}

/** Full name: brand plus anything that isn't the default. "Mug", "Mug Diet", "A-Treat Birch Beer · Diet". */
export function displayName(rb) {
  const v = variantLabel(rb);
  return v === "Original" ? rb.brand : `${rb.brand} ${v}`;
}

/** Search/matching key for a catalog entry, built from its parts so every source agrees. */
export function catalogKey(rb) {
  const type = rb.type && rb.type !== DEFAULT_TYPE ? rb.type : "";
  const style = rb.style && rb.style !== DEFAULT_STYLE ? rb.style : "";
  const key = normalizeName([rb.brand, rb.name ?? "", type, style].join(" "));
  return key || normalizeName(rb.brand) || String(rb.brand ?? "").toLowerCase();
}

/** The key older versions of the app stored ("brand name", before names were split). Still used to look up merge aliases. */
export function legacyKey(brand, name) {
  const key = normalizeName(`${brand} ${name ?? ""}`);
  return key || normalizeName(brand) || String(brand ?? "").toLowerCase();
}
