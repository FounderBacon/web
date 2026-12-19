import { describe, expect, it } from "vitest"
import { rowGap } from "./ledger"
import type { StatDelta } from "./stats"

function row(key: string, values: (number | null)[], bestIndex: number | null): StatDelta {
  return { key, label: key, suffix: "", values, bestIndex, percentFromFirst: values.map(() => null) }
}

describe("rowGap", () => {
  it("mesure l'ecart a la plus faible valeur sur une stat qui monte", () => {
    const gap = rowGap(row("damage", [38, 98, 515], 2))
    expect(gap?.bestIndex).toBe(2)
    expect(gap?.gapPercent).toBeCloseTo(92.6, 1)
  })

  it("se lit pareil sur une stat meilleure basse", () => {
    const gap = rowGap(row("reloadTime", [2.5, 6, 0.9], 2))
    expect(gap?.gapPercent).toBeCloseTo(85, 0)
  })

  it("ignore les colonnes sans valeur", () => {
    const gap = rowGap(row("damage", [null, 50, 100], 2))
    expect(gap?.gapPercent).toBe(50)
  })

  it("ne dit rien en cas d'egalite ou de valeur unique", () => {
    expect(rowGap(row("damage", [10, 10], null))).toBeNull()
    expect(rowGap(row("damage", [null, 10], 1))).toBeNull()
  })
})
