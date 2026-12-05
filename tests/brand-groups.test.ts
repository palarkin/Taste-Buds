import { describe, expect, it } from "vitest";
import { brandKey, groupByBrand } from "@/lib/brand-groups";
import { variantLabel } from "@/lib/variety.mjs";

const rb = (brand: string, name = "", type = "Root Beer", style = "Original") => ({ brand, name, type, style });

describe("brand groups", () => {
  it("treats spellings of one brand as the same", () => {
    expect(brandKey("A.J. Stephan's")).toBe(brandKey("AJ Stephans"));
    expect(brandKey("Adirondack Beverages")).toBe(brandKey("Adirondack"));
    expect(brandKey("A&W")).toBe(brandKey("A & W"));
    expect(brandKey("Sprecher")).not.toBe(brandKey("Sprite"));
  });

  it("groups brands with several root beers and leaves single ones alone, in sorted order", () => {
    const rows = [rb("A-Treat"), rb("A-Treat", "", "Birch Beer"), rb("Abita"), rb("Adirondack"), rb("Adirondack", "Draft Style"), rb("A-Treat", "", "Sarsaparilla")];
    const items = groupByBrand(rows);
    expect(items.map((i) => (i.kind === "single" ? `single:${i.row.brand}` : `brand:${i.brand}(${i.rows.length})`))).toEqual([
      "brand:A-Treat(3)",
      "single:Abita",
      "brand:Adirondack(2)",
    ]);
  });

  it("groups by brand id when there is one", () => {
    const items = groupByBrand([{ ...rb("Mug"), brand_id: "b1" }, { ...rb("Mug", "", "Root Beer", "Diet"), brand_id: "b1" }, { ...rb("Mugs"), brand_id: "b2" }]);
    expect(items.map((i) => i.kind)).toEqual(["brand", "single"]);
  });

  it("lists variations A–Z with Original first when sorting by name", () => {
    const [g] = groupByBrand(
      [rb("Mug", "Floats Vanilla Howler", "Root Beer", "Diet"), rb("Mug", "", "Root Beer", "Diet"), rb("Mug"), rb("Mug", "Floats Vanilla Howler")],
      { byName: true },
    );
    expect(g.kind === "brand" && g.rows.map(variantLabel)).toEqual(["Original", "Diet", "Floats Vanilla Howler", "Floats Vanilla Howler · Diet"]);
  });
});
