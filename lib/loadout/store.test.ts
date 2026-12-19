import { beforeEach, describe, expect, it } from "vitest"
import { LOADOUTS_LIMIT } from "./library"
import { useLoadout, type LoadoutHeroSlot } from "./store"

const hero = (slug: string): LoadoutHeroSlot => ({
  heroSlug: slug,
  heroName: slug,
  heroIconUrl: "",
  heroClass: "soldier",
  rarity: "legendary",
  perkId: `${slug}-perk`,
  perkName: slug,
  perkIcon: "",
  perkDescription: "",
})

beforeEach(() => {
  useLoadout.setState({ ...useLoadout.getInitialState() })
})

describe("loadouts", () => {
  it("garde la copie racine alignee sur le loadout actif", () => {
    useLoadout.getState().setCommander(hero("a"))
    const s = useLoadout.getState()
    expect(s.commander?.heroSlug).toBe("a")
    expect(s.loadouts.find((l) => l.id === s.activeId)?.commander?.heroSlug).toBe("a")
  })

  it("editer un loadout inactif ne touche pas la racine", () => {
    const id = useLoadout.getState().createLoadout({ name: "Other", activate: false })!
    useLoadout.getState().patchLoadout(id, { commander: hero("b") })
    const s = useLoadout.getState()
    expect(s.commander).toBeNull()
    expect(s.loadouts.find((l) => l.id === id)?.commander?.heroSlug).toBe("b")
  })

  it("selectionner un loadout rebascule la racine", () => {
    const id = useLoadout.getState().createLoadout({ name: "B", content: { commander: hero("b") } })!
    expect(useLoadout.getState().commander?.heroSlug).toBe("b")
    useLoadout.getState().selectLoadout("default")
    expect(useLoadout.getState().commander).toBeNull()
    useLoadout.getState().selectLoadout(id)
    expect(useLoadout.getState().commander?.heroSlug).toBe("b")
  })

  it("duplique avec un nom libre et active la copie", () => {
    useLoadout.getState().setCommander(hero("a"))
    const id = useLoadout.getState().duplicateLoadout("default")!
    const s = useLoadout.getState()
    expect(s.activeId).toBe(id)
    expect(s.loadouts.find((l) => l.id === id)?.name).toBe("My loadout copy")
    expect(s.commander?.heroSlug).toBe("a")
  })

  it("supprimer l'actif bascule sur un autre, et le dernier est vide au lieu d'etre supprime", () => {
    const id = useLoadout.getState().createLoadout({ name: "B", content: { commander: hero("b") } })!
    useLoadout.getState().deleteLoadout(id)
    expect(useLoadout.getState().activeId).toBe("default")
    useLoadout.getState().setCommander(hero("a"))
    useLoadout.getState().deleteLoadout("default")
    expect(useLoadout.getState().loadouts).toHaveLength(1)
    expect(useLoadout.getState().commander).toBeNull()
  })

  it("plafonne le nombre de loadouts", () => {
    for (let i = 0; i < LOADOUTS_LIMIT + 3; i += 1) useLoadout.getState().createLoadout({ name: `L${i}` })
    expect(useLoadout.getState().loadouts).toHaveLength(LOADOUTS_LIMIT)
    expect(useLoadout.getState().createLoadout()).toBeNull()
  })
})
