import { describe, expect, it } from "vitest";
import { catalogKey, displayName, splitVariety, tidyStyle, tidyType, variantLabel } from "@/lib/variety.mjs";

const rb = (brand: string, name: string, type = "Root Beer", style = "Original") => ({ brand, name, type, style });

describe("splitVariety", () => {
  it("pulls type and style out of the name", () => {
    expect(splitVariety({ brand: "Mug", name: "Root Beer" })).toEqual({ name: "", type: "Root Beer", style: "Original" });
    expect(splitVariety({ brand: "Mug", name: "Diet Root Beer" })).toEqual({ name: "", type: "Root Beer", style: "Diet" });
    expect(splitVariety({ brand: "Mug", name: "Floats Vanilla Howler" })).toEqual({ name: "Floats Vanilla Howler", type: "Root Beer", style: "Original" });
    expect(splitVariety({ brand: "Mug", name: "Diet Floats Vanilla Howler" })).toEqual({ name: "Floats Vanilla Howler", type: "Root Beer", style: "Diet" });
    expect(splitVariety({ brand: "A-Treat", name: "Diet Birch Beer" })).toEqual({ name: "", type: "Birch Beer", style: "Diet" });
    expect(splitVariety({ brand: "A-Treat", name: "Sarsaparilla" })).toEqual({ name: "", type: "Sarsaparilla", style: "Original" });
    expect(splitVariety({ brand: "Adirondack", name: "Waist Watcher Diet Root Beer" })).toEqual({ name: "Waist Watcher", type: "Root Beer", style: "Diet" });
    expect(splitVariety({ brand: "AJ Stephans", name: "Olde Style Sarsaparilla" })).toEqual({ name: "Olde Style", type: "Sarsaparilla", style: "Original" });
    expect(splitVariety({ brand: "AJ Stephans", name: "Pure Cane Sugar Root Beer" })).toEqual({ name: "Pure Cane Sugar", type: "Root Beer", style: "Original" });
    expect(splitVariety({ brand: "A&W", name: "Zero Sugar Root Beer" })).toMatchObject({ name: "", style: "Zero Sugar" });
    expect(splitVariety({ brand: "Dog n Suds", name: "Sugar Free Root Beer" })).toMatchObject({ name: "", style: "Sugar Free" });
  });

  it("keeps label words in the name", () => {
    expect(splitVariety({ brand: "Foodtown", name: "Old Fashioned Root Beer" }).name).toBe("Old Fashioned");
    expect(splitVariety({ brand: "Adirondack", name: "Draft Style" }).name).toBe("Draft Style");
  });

  it("uses an old style value as a hint and drops category tags", () => {
    expect(splitVariety({ brand: "Polar", name: "Root Beer", hint: "Birch beer" })).toEqual({ name: "", type: "Birch Beer", style: "Original" });
    expect(splitVariety({ brand: "IBC", name: "Root Beer", hint: "Diet" })).toMatchObject({ style: "Diet" });
    expect(splitVariety({ brand: "Sprecher", name: "Root Beer", hint: "Craft" })).toEqual({ name: "", type: "Root Beer", style: "Original" });
  });

  it("lets explicit type and style win", () => {
    expect(splitVariety({ brand: "Mug", name: "Floats Vanilla Howler", style: "diet" })).toMatchObject({ name: "Floats Vanilla Howler", style: "Diet" });
    expect(splitVariety({ brand: "Mug", name: "", type: "birch beer" })).toMatchObject({ type: "Birch Beer" });
  });

  it("treats the brand repeated, or 'Original', as the flagship", () => {
    expect(splitVariety({ brand: "Mug", name: "Mug Root Beer" }).name).toBe("");
    expect(splitVariety({ brand: "Mug", name: "Original" }).name).toBe("");
  });
});

describe("names", () => {
  it("skips defaults so nothing reads 'Original Original'", () => {
    expect(variantLabel(rb("Mug", ""))).toBe("Original");
    expect(variantLabel(rb("Mug", "", "Root Beer", "Diet"))).toBe("Diet");
    expect(variantLabel(rb("Mug", "Floats Vanilla Howler"))).toBe("Floats Vanilla Howler");
    expect(variantLabel(rb("Mug", "Floats Vanilla Howler", "Root Beer", "Diet"))).toBe("Floats Vanilla Howler · Diet");
    expect(variantLabel(rb("A-Treat", "", "Birch Beer", "Diet"))).toBe("Birch Beer · Diet");
  });

  it("builds full names the same way", () => {
    expect(displayName(rb("Mug", ""))).toBe("Mug");
    expect(displayName(rb("Mug", "", "Root Beer", "Diet"))).toBe("Mug Diet");
    expect(displayName(rb("Mug", "Floats Vanilla Howler", "Root Beer", "Diet"))).toBe("Mug Floats Vanilla Howler · Diet");
    expect(displayName(rb("A-Treat", "", "Sarsaparilla"))).toBe("A-Treat Sarsaparilla");
  });

  it("gives each variety its own key, and the same key however it arrived", () => {
    const fromLog = { brand: "Mug", ...splitVariety({ brand: "Mug", name: "Floats Vanilla Howler", style: "Diet" }) };
    const fromImport = { brand: "Mug", ...splitVariety({ brand: "Mug", name: "Diet Floats Vanilla Howler Root Beer" }) };
    expect(catalogKey(fromLog)).toBe(catalogKey(fromImport));
    expect(catalogKey(rb("Mug", ""))).not.toBe(catalogKey(rb("Mug", "", "Root Beer", "Diet")));
    expect(catalogKey(rb("A-Treat", ""))).not.toBe(catalogKey(rb("A-Treat", "", "Birch Beer")));
  });

  it("tidies typed types and styles", () => {
    expect(tidyStyle("diet")).toBe("Diet");
    expect(tidyStyle("")).toBe("Original");
    expect(tidyStyle("zero")).toBe("Zero Sugar");
    expect(tidyStyle("Caffeine Free")).toBe("Other");
    expect(tidyStyle("Zero/Sugar Free")).toBe("Zero Sugar");
    expect(tidyStyle("Low Sugar")).toBe("Low Sugar");
    expect(tidyStyle("probiotic")).toBe("Probiotic");
    expect(tidyType("sarsaparilla")).toBe("Sarsaparilla");
    expect(tidyType("")).toBe("Root Beer");
    expect(tidyType("Birch")).toBe("Birch Beer");
    expect(tidyType("Ginger")).toBe("Ginger Beer");
    expect(tidyType("seltzer")).toBe("Other");
    expect(splitVariety({ brand: "Bundaberg", name: "Ginger Root Beer" })).toMatchObject({ name: "Ginger", type: "Root Beer" });
  });
});
