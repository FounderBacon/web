import type { LoadoutHeroSlot, LoadoutTeamPerk } from "./store"

/**
 * Un loadout nomme : une equipe de heros (commandant, soutiens, perk d'equipe).
 *
 * L'offensive F.O.R.T. n'en fait pas partie : c'est une valeur du compte, la
 * meme quel que soit l'equipe choisie.
 */
export interface NamedLoadout {
  id: string
  name: string
  createdAt: number
  commander: LoadoutHeroSlot | null
  support: (LoadoutHeroSlot | null)[]
  teamPerks: LoadoutTeamPerk[]
}

export type LoadoutContent = Pick<NamedLoadout, "commander" | "support" | "teamPerks">

export const SUPPORT_SLOTS = 5
// Limite douce, comme pour les anciens presets : evite de gonfler le localStorage.
export const LOADOUTS_LIMIT = 20
export const DEFAULT_LOADOUT_ID = "default"
export const DEFAULT_LOADOUT_NAME = "My loadout"

export function emptyContent(): LoadoutContent {
  return { commander: null, support: Array(SUPPORT_SLOTS).fill(null), teamPerks: [] }
}

/** Support ramene a cinq emplacements : un export ancien ou un lien peut en porter moins. */
export function padSupport(support: (LoadoutHeroSlot | null)[]): (LoadoutHeroSlot | null)[] {
  return Array.from({ length: SUPPORT_SLOTS }, (_, i) => support[i] ?? null)
}

export function newLoadout(id: string, name: string, createdAt: number, content?: Partial<LoadoutContent>): NamedLoadout {
  const base = emptyContent()
  return {
    id,
    name: name.trim().slice(0, 60) || DEFAULT_LOADOUT_NAME,
    createdAt,
    commander: content?.commander ?? base.commander,
    support: padSupport(content?.support ?? base.support),
    teamPerks: content?.teamPerks ?? base.teamPerks,
  }
}

/** Nom libre pour une copie : "Main squad copy", puis "Main squad copy 2"... */
export function copyName(name: string, existing: string[]): string {
  const taken = new Set(existing)
  const base = `${name} copy`
  if (!taken.has(base)) return base.slice(0, 60)
  for (let n = 2; n < 100; n += 1) {
    const candidate = `${base} ${n}`
    if (!taken.has(candidate)) return candidate.slice(0, 60)
  }
  return base.slice(0, 60)
}

export function isEmptyLoadout(content: LoadoutContent): boolean {
  return content.commander === null && !content.support.some(Boolean) && content.teamPerks.length === 0
}

/**
 * Colonnes du comparateur qui utilisent chaque loadout.
 *
 * Une colonne sans loadout choisi suit celui qui est actif : elle compte donc
 * pour lui. Une colonne liee a un loadout supprime retombe, elle aussi, sur
 * l'actif — c'est ce que le calcul fait.
 *
 * @returns index de colonne (0-based) par identifiant de loadout.
 */
export function loadoutUsage(
  columns: { loadoutId?: string }[],
  loadoutIds: string[],
  activeId: string,
): Record<string, number[]> {
  const known = new Set(loadoutIds)
  const usage: Record<string, number[]> = {}
  columns.forEach((column, index) => {
    const id = column.loadoutId && known.has(column.loadoutId) ? column.loadoutId : activeId
    ;(usage[id] ??= []).push(index)
  })
  return usage
}

/**
 * Meme equipe ? Compare les heros et le perk d'equipe, pas le nom : un lien
 * partage qui retrouve une equipe deja dans la liste doit la selectionner plutot
 * qu'en ajouter une copie a chaque rechargement.
 */
export function sameContent(a: LoadoutContent, b: LoadoutContent): boolean {
  const slugs = (content: LoadoutContent) => content.support.map((s) => s?.heroSlug ?? "").join(",")
  return (
    (a.commander?.heroSlug ?? "") === (b.commander?.heroSlug ?? "") &&
    slugs(padContent(a)) === slugs(padContent(b)) &&
    (a.teamPerks[0]?.perkId ?? "") === (b.teamPerks[0]?.perkId ?? "")
  )
}

function padContent(content: LoadoutContent): LoadoutContent {
  return { ...content, support: padSupport(content.support) }
}

/** "Loadout 2", "Loadout 3"... : un nom libre pour une equipe creee sans nom. */
export function nextLoadoutName(existing: string[]): string {
  const taken = new Set(existing)
  for (let n = existing.length + 1; n < 1000; n += 1) {
    const candidate = `Loadout ${n}`
    if (!taken.has(candidate)) return candidate
  }
  return "Loadout"
}
