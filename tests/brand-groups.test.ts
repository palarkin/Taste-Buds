import { describe, expect, it } from "vitest";
import { brandKey, groupByBrand, variationLabel } from "@/lib/brand-groups";

const rb = (brand: string, name = "Root Beer") => ({ brand, name });

describe("brand groups", () => {
  it("treats spellings of one brand as the same", () => {
    expect(brandKey("A.J. Stephan's")).toBe(brandKey("AJ Stephans"));
    expect(brandKey("Adirondack Beverages")).toBe(brandKey("Adirondack"));
    expect(brandKey("A&W")).toBe(brandKey("A & W"));
    expect(brandKey("Sprecher")).not.toBe(brandKey("Sprite"));
  });

  it("calls the plain root beer Original and keeps other names", () => {
    expect(variationLabel(rb("A-Treat"))).toBe("Original");
    expect(variationLabel(rb("A-Treat", "Diet Birch Beer"))).toBe("Diet Birch Beer");
  });

  it("groups brands with several root beers and leaves single ones alone, in sorted order", () => {
    const rows = [
      rb("A-Treat"),
      rb("A-Treat", "Birch Beer"),
      rb("Abita"),
      rb("Adirondack Beverages"),
      rb("Adirondack", "Draft Style"),
      rb("A-Treat", "Sarsaparilla"),
    ];
    const items = groupByBrand(rows);
    expect(items.map((i) => (i.kind === "single" ? `single:${i.row.brand}` : `brand:${i.brand}(${i.rows.length})`))).toEqual([
      "brand:A-Treat(3)",
      "single:Abita",
      "brand:Adirondack(2)",
    ]);
    const atreat = items[0];
    expect(atreat.kind === "brand" && atreat.rows.map(variationLabel)).toEqual(["Original", "Birch Beer", "Sarsaparilla"]);
  });

  it("lists variations A–Z with Original first when sorting by name", () => {
    const [g] = groupByBrand([rb("A.J. Stephan's", "Sarsaparilla"), rb("AJ Stephans", "Birch Beer"), rb("AJ Stephans")], { byName: true });
    expect(g.kind === "brand" && g.rows.map(variationLabel)).toEqual(["Original", "Birch Beer", "Sarsaparilla"]);
    expect(g.kind === "brand" && g.brand).toBe("AJ Stephans");
  });
});
