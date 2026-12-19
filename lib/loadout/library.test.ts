import { describe, expect, it } from "vitest"
import { nextLoadoutName, copyName, emptyContent, isEmptyLoadout, loadoutUsage, newLoadout, padSupport, sameContent } from "./library"

describe("copyName", () => {
  it("suffixe puis numerote les copies", () => {
    expect(copyName("Main", ["Main"])).toBe("Main copy")
    expect(copyName("Main", ["Main", "Main copy"])).toBe("Main copy 2")
    expect(copyName("Main", ["Main", "Main copy", "Main copy 2"])).toBe("Main copy 3")
  })
})

describe("newLoadout", () => {
  it("borne le nom et complete le support a cinq slots", () => {
    const l = newLoadout("a", "  ", 1, { support: [] })
    expect(l.name).toBe("My loadout")
    expect(l.support).toHaveLength(5)
    expect(isEmptyLoadout(l)).toBe(true)
    expect(padSupport([null])).toHaveLength(5)
  })
})

describe("loadoutUsage", () => {
  it("rattache une colonne sans loadout a l'actif", () => {
    const usage = loadoutUsage([{ loadoutId: "b" }, {}, { loadoutId: "b" }], ["a", "b"], "a")
    expect(usage).toEqual({ b: [0, 2], a: [1] })
  })

  it("retombe sur l'actif quand le loadout lie n'existe plus", () => {
    expect(loadoutUsage([{ loadoutId: "gone" }], ["a"], "a")).toEqual({ a: [0] })
  })
})

describe("emptyContent", () => {
  it("n'a ni heros ni perk", () => {
    expect(isEmptyLoadout(emptyContent())).toBe(true)
  })
})

describe("sameContent", () => {
  const hero = (slug: string) => ({
    heroSlug: slug, heroName: slug, heroIconUrl: "", heroClass: "soldier" as const, rarity: "legendary" as const,
    perkId: slug, perkName: slug, perkIcon: "", perkDescription: "",
  })
  it("ignore le nom et le padding du support", () => {
    const a = newLoadout("a", "A", 1, { commander: hero("x"), support: [hero("y")] })
    const b = newLoadout("b", "B", 2, { commander: hero("x"), support: [hero("y"), null, null] })
    expect(sameContent(a, b)).toBe(true)
  })
  it("distingue deux equipes differentes", () => {
    const a = newLoadout("a", "A", 1, { commander: hero("x") })
    const b = newLoadout("b", "B", 2, { commander: hero("z") })
    expect(sameContent(a, b)).toBe(false)
  })
})

describe("nextLoadoutName", () => {
  it("donne un nom libre", () => {
    expect(nextLoadoutName(["My loadout"])).toBe("Loadout 2")
    expect(nextLoadoutName(["My loadout", "Loadout 2"])).toBe("Loadout 3")
  })
})
