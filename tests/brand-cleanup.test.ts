import { describe, expect, it } from "vitest";
import { findCleanupGroups, suggestSplit, words } from "@/lib/brand-cleanup";

let n = 0;
const e = (brand: string, name = "", extra: Partial<{ type: string; style: string; company: string | null; brandId: string }> = {}) => ({
  id: `id${++n}`,
  brandId: extra.brandId ?? `b-${brand}`,
  brand,
  name,
  type: extra.type ?? "Root Beer",
  style: extra.style ?? "Original",
  company: extra.company ?? null,
  ratings: 0,
});

describe("brand cleanup", () => {
  it("splits hyphenated store prefixes but not brand names", () => {
    expect(words("Aldi-Benner Company Suds")).toEqual(["Aldi", "Benner", "Company", "Suds"]);
    expect(words("A-Treat")).toEqual(["A-Treat"]);
    expect(words("Hy-Vee")).toEqual(["Hy-Vee"]);
  });

  it("splits the Aldi entries", () => {
    const [g] = findCleanupGroups([
      e("Aldi Summit"),
      e("Aldi Summit Sudz"),
      e("Aldi Summit Vintage Soda Pop"),
      e("Aldi Vitalife Prebiotic Soda"),
      e("Aldi-Benner Company Suds"),
    ]);
    expect(g.label).toBe("Aldi");
    expect(g.entries.map((x) => x.suggested)).toEqual([
      { company: "Aldi", brand: "Summit", name: "", type: "Root Beer", style: "Original" },
      { company: "Aldi", brand: "Summit", name: "Sudz", type: "Root Beer", style: "Original" },
      { company: "Aldi", brand: "Summit", name: "Vintage Soda Pop", type: "Root Beer", style: "Original" },
      { company: "Aldi", brand: "Vitalife", name: "", type: "Root Beer", style: "Prebiotic" },
      { company: "Aldi", brand: "Benner Company", name: "Suds", type: "Root Beer", style: "Original" },
    ]);
  });

  it("groups one brand listed under longer names", () => {
    const [g] = findCleanupGroups([e("Henry Weinhard's"), e("Henry Weinhard's Vanilla Cream")]);
    expect(g.entries.map((x) => [x.suggested.brand, x.suggested.name])).toEqual([
      ["Henry Weinhard's", ""],
      ["Henry Weinhard's", "Vanilla Cream"],
    ]);
  });

  it("leaves brands that are already right alone", () => {
    expect(findCleanupGroups([e("Mug", "", { brandId: "m" }), e("Mug", "Floats Vanilla Howler", { brandId: "m" }), e("Barq's")])).toEqual([]);
    expect(findCleanupGroups([e("Summit", "", { company: "Aldi" }), e("Summit", "Sudz", { company: "Aldi" })])).toEqual([]);
  });

  it("skips dismissed groups", () => {
    expect(findCleanupGroups([e("Big K"), e("Big Red")], new Set(["big"]))).toEqual([]);
  });

  it("keeps type and style from the title", () => {
    expect(suggestSplit(e("Kroger Big K Diet Root Beer"), [])).toMatchObject({ company: "Kroger", brand: "Big K", name: "", style: "Diet" });
  });
});

describe("brand cleanup, unrelated brands", () => {
  it("doesn't make a shared first word a brand", () => {
    expect(findCleanupGroups([e("Big K"), e("Big Red")])).toEqual([]);
    expect(findCleanupGroups([e("Dr. Brown's"), e("Dr. Pepper")])).toEqual([]);
  });
});
