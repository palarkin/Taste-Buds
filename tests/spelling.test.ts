import { describe, expect, it } from "vitest";
import { closeness, suggestSpellings } from "@/lib/spelling";

const n = (name: string, count = 1) => ({ name, count });

describe("spelling suggestions", () => {
  it("catches typos", () => {
    expect(closeness("Baumiester", "Baumeister")?.likely).toBe(true);
    expect(closeness("Bunderburg", "Bundaberg")).toMatchObject({ likely: false });
    expect(closeness("Duthers Brewing Company", "Druthers")?.likely).toBe(true);
    expect(closeness("Johnie Ryan", "Johnnie Ryan")?.likely).toBe(true);
  });

  it("leaves different names alone", () => {
    expect(closeness("Dad's", "Dang")).toBeNull();
    expect(closeness("Mug", "Bug")).toBeNull();
    expect(closeness("Sprecher", "Sprite")).toBeNull();
    expect(closeness("Frostie", "Frostop")).toBeNull();
    expect(closeness("Boylan", "Bowl and Basket")).toBeNull();
  });

  it("ignores spellings that already match", () => {
    expect(closeness("A.J. Stephan's", "AJ Stephans")).toBeNull();
    expect(closeness("Cicero Beverage Co", "Cicero")).toBeNull();
  });

  it("asks, rather than assumes, about a name with extra words", () => {
    expect(closeness("Dang That's Good", "Dang")).toEqual({ score: 0.5, likely: false });
  });

  it("prefers catalog names, then the most-used spelling in the file", () => {
    const s = suggestSpellings([n("Baumiester"), n("Dang", 2), n("Dang That's Good"), n("Frostie", 2), n("Bunderburg")], ["Baumeister", "Frostie"]);
    expect(s).toEqual([
      { from: "Baumiester", to: "Baumeister", count: 1, inCatalog: true, likely: true },
      { from: "Dang That's Good", to: "Dang", count: 1, inCatalog: false, likely: false },
    ]);
  });

  it("does not chain within the file", () => {
    const s = suggestSpellings([n("Bundaberg", 3), n("Bunderburg"), n("Bundaburg")], []);
    expect(s.every((x) => x.to === "Bundaberg")).toBe(true);
  });
});
