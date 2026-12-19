import { create } from "zustand"
import { persist } from "zustand/middleware"
import type { HeroClass } from "@/lib/api/heroes"
import type { Rarity } from "@/lib/types/shared"
import {
  copyName,
  DEFAULT_LOADOUT_ID,
  DEFAULT_LOADOUT_NAME,
  emptyContent,
  LOADOUTS_LIMIT,
  newLoadout,
  nextLoadoutName,
  padSupport,
  SUPPORT_SLOTS,
  type LoadoutContent,
  type NamedLoadout,
} from "./library"

// ── Types ────────────────────────────────────────────────────────

// Slot d'un hero dans le loadout (commander ou support)
export interface LoadoutHeroSlot {
  heroSlug: string
  heroName: string
  heroIconUrl: string
  heroClass: HeroClass
  rarity: Rarity
  // perkId du commander perk OU du standard perk selon le slot
  perkId: string
  perkName: string
  perkIcon: string
  perkDescription: string
}

export interface LoadoutTeamPerk {
  perkId: string
  name: string
  icon: string
  requirements: string
  description?: string
}

export type { NamedLoadout } from "./library"

// ── State ────────────────────────────────────────────────────────

/**
 * Plusieurs loadouts nommes, dont un est actif.
 *
 * `commander`, `support` et `teamPerks` restent a la racine et refletent
 * TOUJOURS le loadout actif : c'est ce que lisent les fiches d'arme et de
 * piege, et les reecrire pour qu'elles suivent un identifiant aurait touche
 * une dizaine de fichiers sans rien changer a leur comportement. Toute
 * ecriture passe par `withLoadout`, qui tient la copie racine alignee.
 */
interface LoadoutState {
  commander: LoadoutHeroSlot | null
  support: (LoadoutHeroSlot | null)[]
  teamPerks: LoadoutTeamPerk[]
  loadouts: NamedLoadout[]
  activeId: string
  // Offensive du compte (F.O.R.T.) - applique en defaut sur les pages d'arme
  offensive: number
}

type LoadoutPatch = Partial<LoadoutContent> & { name?: string }

interface LoadoutActions {
  // Ecrivent dans le loadout actif.
  setCommander: (slot: LoadoutHeroSlot | null) => void
  setSupport: (index: number, slot: LoadoutHeroSlot | null) => void
  toggleTeamPerk: (perk: LoadoutTeamPerk) => void
  setTeamPerk: (perk: LoadoutTeamPerk | null) => void
  setOffensive: (value: number) => void
  clear: () => void
  // Gestion de la liste.
  patchLoadout: (id: string, patch: LoadoutPatch) => void
  selectLoadout: (id: string) => void
  // Renvoie l'identifiant cree, ou null si la limite est atteinte.
  createLoadout: (options?: { name?: string; content?: Partial<LoadoutContent>; activate?: boolean }) => string | null
  duplicateLoadout: (id: string) => string | null
  deleteLoadout: (id: string) => void
}

function genId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

const initialLoadout = newLoadout(DEFAULT_LOADOUT_ID, DEFAULT_LOADOUT_NAME, 0)

const initialState: LoadoutState = {
  ...emptyContent(),
  loadouts: [initialLoadout],
  activeId: DEFAULT_LOADOUT_ID,
  offensive: 0,
}

function mirror(loadout: NamedLoadout): LoadoutContent {
  return { commander: loadout.commander, support: loadout.support, teamPerks: loadout.teamPerks }
}

/** Applique un changement a un loadout et realigne la copie racine si c'est l'actif. */
function withLoadout(state: LoadoutState, id: string, patch: LoadoutPatch): Partial<LoadoutState> {
  let found: NamedLoadout | null = null
  const loadouts = state.loadouts.map((l) => {
    if (l.id !== id) return l
    found = {
      ...l,
      ...(patch.name !== undefined && { name: patch.name.trim().slice(0, 60) || l.name }),
      ...(patch.commander !== undefined && { commander: patch.commander }),
      ...(patch.support !== undefined && { support: padSupport(patch.support) }),
      ...(patch.teamPerks !== undefined && { teamPerks: patch.teamPerks }),
    }
    return found
  })
  if (!found) return {}
  return id === state.activeId ? { loadouts, ...mirror(found) } : { loadouts }
}

export const useLoadout = create<LoadoutState & LoadoutActions>()(
  persist(
    (set) => ({
      ...initialState,

      setCommander: (slot) => set((state) => withLoadout(state, state.activeId, { commander: slot })),

      setSupport: (index, slot) =>
        set((state) => {
          if (index < 0 || index >= SUPPORT_SLOTS) return state
          const next = [...state.support]
          next[index] = slot
          return withLoadout(state, state.activeId, { support: next })
        }),

      // Single select : un seul team perk actif a la fois.
      // Toggle : si meme perkId clique -> deselect ; sinon -> remplace.
      toggleTeamPerk: (perk) =>
        set((state) => {
          const isSame = state.teamPerks[0]?.perkId === perk.perkId
          return withLoadout(state, state.activeId, { teamPerks: isSame ? [] : [perk] })
        }),

      // Set direct (utilise par le chargement depuis URL/preset).
      setTeamPerk: (perk) => set((state) => withLoadout(state, state.activeId, { teamPerks: perk ? [perk] : [] })),

      setOffensive: (value) => set({ offensive: Math.max(0, value | 0) }),

      clear: () => set((state) => withLoadout(state, state.activeId, emptyContent())),

      patchLoadout: (id, patch) => set((state) => withLoadout(state, id, patch)),

      selectLoadout: (id) =>
        set((state) => {
          const target = state.loadouts.find((l) => l.id === id)
          return target ? { activeId: id, ...mirror(target) } : state
        }),

      createLoadout: (options) => {
        let createdId: string | null = null
        set((state) => {
          if (state.loadouts.length >= LOADOUTS_LIMIT) return state
          createdId = genId()
          const created = newLoadout(
            createdId,
            options?.name ?? nextLoadoutName(state.loadouts.map((l) => l.name)),
            Date.now(),
            options?.content,
          )
          const loadouts = [...state.loadouts, created]
          return options?.activate === false ? { loadouts } : { loadouts, activeId: created.id, ...mirror(created) }
        })
        return createdId
      },

      duplicateLoadout: (id) => {
        let createdId: string | null = null
        set((state) => {
          const source = state.loadouts.find((l) => l.id === id)
          if (!source || state.loadouts.length >= LOADOUTS_LIMIT) return state
          createdId = genId()
          const copy = newLoadout(
            createdId,
            copyName(source.name, state.loadouts.map((l) => l.name)),
            Date.now(),
            mirror(source),
          )
          return { loadouts: [...state.loadouts, copy], activeId: copy.id, ...mirror(copy) }
        })
        return createdId
      },

      deleteLoadout: (id) =>
        set((state) => {
          // Il en faut toujours un : supprimer le dernier le vide a la place.
          if (state.loadouts.length <= 1) return withLoadout(state, id, emptyContent())
          const loadouts = state.loadouts.filter((l) => l.id !== id)
          if (id !== state.activeId) return { loadouts }
          const next = loadouts[0]
          return { loadouts, activeId: next.id, ...mirror(next) }
        }),
    }),
    {
      name: "fbcn-loadout",
      version: 3,
      migrate: (persisted, version) => {
        const old = (persisted ?? {}) as Partial<LoadoutState> & { presets?: unknown }
        // v1 -> v2 : ajout du champ offensive
        const offensive = version < 2 ? 0 : (old.offensive ?? 0)
        if (version >= 3) return { ...old, offensive } as LoadoutState & LoadoutActions

        // v2 -> v3 : le loadout unique devient le premier de la liste, et les
        // anciens presets (stockes a part) deviennent des loadouts a leur tour.
        const first = newLoadout(DEFAULT_LOADOUT_ID, DEFAULT_LOADOUT_NAME, 0, {
          commander: old.commander ?? null,
          support: old.support ?? [],
          teamPerks: old.teamPerks ?? [],
        })
        const loadouts = [first, ...readLegacyPresets()].slice(0, LOADOUTS_LIMIT)
        return {
          ...mirror(first),
          loadouts,
          activeId: first.id,
          offensive,
        } as LoadoutState & LoadoutActions
      },
    },
  ),
)

interface LegacyPreset {
  id: string
  name: string
  createdAt: number
  snapshot: LoadoutContent
}

// Les presets d'avant vivaient dans leur propre cle du localStorage. Ils ne sont
// pas supprimes : seulement recopies.
function readLegacyPresets(): NamedLoadout[] {
  if (typeof window === "undefined") return []
  try {
    const raw = window.localStorage.getItem("fbcn-loadout-presets")
    if (!raw) return []
    const presets = (JSON.parse(raw) as { state?: { presets?: LegacyPreset[] } }).state?.presets ?? []
    return presets
      .filter((p) => p && p.id && p.snapshot)
      .map((p) => newLoadout(p.id, p.name, p.createdAt ?? 0, p.snapshot))
      .reverse()
  } catch {
    return []
  }
}
