export declare const DEFAULT_TYPE: "Root Beer";
export declare const OTHER: "Other";
export declare const TYPES: string[];
export declare const DEFAULT_STYLE: "Original";
export declare const STYLES: string[];

/** The parts of a catalog entry that make up its name. `name` is "" for the brand's flagship. */
export type VarietyParts = { brand: string; name: string; type: string | null; style: string | null };

export declare function normalizeName(input: string | null | undefined): string;
export declare function brandKey(brand: string): string;
export declare function tidyType(value: string | null | undefined): string;
export declare function tidyStyle(value: string | null | undefined): string;
export declare function splitVariety(input: {
  brand?: string;
  name?: string | null;
  hint?: string | null;
  type?: string | null;
  style?: string | null;
}): { name: string; type: string; style: string };
export declare function variantLabel(rb: Omit<VarietyParts, "brand">): string;
export declare function displayName(rb: VarietyParts): string;
export declare function catalogKey(rb: VarietyParts): string;
export declare function legacyKey(brand: string, name?: string | null): string;
