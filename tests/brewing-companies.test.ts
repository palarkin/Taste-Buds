import { describe, expect, it } from "vitest";
import { knownBrewingCompany, suggestBrewingCompany } from "@/lib/brewing-companies";

describe("brewing company suggestions", () => {
  it("knows big brands however they're typed", () => {
    expect(knownBrewingCompany("A&W")).toBe("Keurig Dr Pepper");
    expect(knownBrewingCompany("a & w root beer")).toBe("Keurig Dr Pepper");
    expect(knownBrewingCompany("Barqs")).toBe("The Coca-Cola Company");
    expect(knownBrewingCompany("Some Tiny Craft Soda")).toBeNull();
    expect(knownBrewingCompany("")).toBeNull();
  });

  it("prefers what the club recorded for the brand over the built-in list", () => {
    const recorded = [
      { brand: "A & W", maker: "A&W Restaurants" },
      { brand: "A&W", maker: "A&W Restaurants" },
      { brand: "A&W", maker: "Keurig Dr Pepper" },
      { brand: "Sprecher", maker: "Sprecher Brewing Company" },
    ];
    expect(suggestBrewingCompany("A&W", recorded)).toBe("A&W Restaurants");
    expect(suggestBrewingCompany("Mug", recorded)).toBe("PepsiCo");
    expect(suggestBrewingCompany("Unknown Brand", recorded)).toBeNull();
  });

  it("ignores blank recorded values", () => {
    expect(suggestBrewingCompany("Mug", [{ brand: "Mug", maker: "  " }])).toBe("PepsiCo");
  });
});
