import { isLowerBetter, type StatDelta } from "./stats"

export interface RowGap {
  // Index de la meilleure colonne de la ligne.
  bestIndex: number
  // Ecart entre la meilleure et la pire valeur, en % de la plus grande des deux.
  // Borne a 100 par construction : "93%" veut dire que la pire colonne n'atteint
  // que 7% de ce que fait la meilleure. Se lit donc pareil sur une stat qui
  // monte et sur une stat qui baisse (rechargement), sans calcul.
  gapPercent: number
}

/**
 * Colonne gagnante d'une ligne et ecart qui la separe de la plus faible, ou
 * null quand rien n'est departage (egalite, ou une seule valeur presente).
 */
export function rowGap(row: StatDelta): RowGap | null {
  if (row.bestIndex === null) return null
  const present = row.values.filter((v): v is number => v !== null)
  if (present.length < 2) return null

  const best = row.values[row.bestIndex]
  if (best === null) return null
  const worst = isLowerBetter(row.key) ? Math.max(...present) : Math.min(...present)
  const scale = Math.max(Math.abs(best), Math.abs(worst))
  if (scale === 0) return null

  return { bestIndex: row.bestIndex, gapPercent: (Math.abs(best - worst) / scale) * 100 }
}
