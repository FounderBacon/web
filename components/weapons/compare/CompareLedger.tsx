"use client"

import { useMemo, useState } from "react"
import { Search, Star } from "lucide-react"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { CMP_STICKY_TOP } from "@/lib/compare/grid"
import { useCompareT } from "@/lib/compare/i18n"
import { rowGap } from "@/lib/compare/ledger"
import { COMPARE_STAT_DESC, type CompareGroupResult, type StatDelta } from "@/lib/compare/stats"
import { STAT_DESC } from "@/lib/constants"
import { formatStat } from "@/lib/format"

interface CompareLedgerProps {
  groups: CompareGroupResult[]
  names: (string | null)[]
  colors: string[]
  // Colonne qui domine chaque categorie, par libelle (voir lib/compare/verdict.ts).
  leaderByGroup: Record<string, number | null>
  onlyDifferences?: boolean
}

// Colonnes : stat, une par arme, puis meilleur et ecart. Les deux dernieres
// n'existent qu'a partir de md : en dessous, la cellule gagnante est deja
// marquee et l'ecart passe sur la ligne du libelle.
function ledgerVars(columnCount: number): React.CSSProperties {
  return {
    "--led-row": `minmax(120px,1.4fr) repeat(${columnCount},minmax(0,1fr)) minmax(100px,1fr) 64px`,
    "--led-values": `repeat(${columnCount},minmax(0,1fr))`,
  } as React.CSSProperties
}

const LED_ROW = "md:grid md:[grid-template-columns:var(--led-row)]"
const LED_VALUES = "grid [grid-template-columns:var(--led-values)] md:contents"

function Swatch({ color }: { color: string | undefined }) {
  return <span className="inline-block size-2 shrink-0" style={{ backgroundColor: color }} aria-hidden />
}

function Row({ row, labels, colors }: { row: StatDelta; labels: string[]; colors: string[] }) {
  const t = useCompareT()
  const desc = COMPARE_STAT_DESC[row.key] ?? STAT_DESC[row.key]
  const gap = rowGap(row)
  const gapText = gap ? `${Math.round(gap.gapPercent)}%` : "-"

  return (
    <div className={`border-b border-border/30 px-3 py-2 transition-colors last:border-b-0 hover:bg-muted/20 md:items-stretch md:px-4 ${LED_ROW}`}>
      <div className="mb-1 flex items-center justify-between gap-2 md:mb-0 md:py-1">
        {desc ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <span className="cursor-help truncate text-sm text-foreground underline decoration-dotted decoration-muted-foreground/60 underline-offset-2">
                {row.label}
              </span>
            </TooltipTrigger>
            <TooltipContent side="right" className="max-w-64 bg-popover text-popover-foreground">
              <p className="text-xs">{desc}</p>
            </TooltipContent>
          </Tooltip>
        ) : (
          <span className="truncate text-sm text-foreground">{row.label}</span>
        )}
        <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground md:hidden" title={t.gapHint}>
          {gap ? `${t.colGap} ${gapText}` : ""}
        </span>
      </div>

      <div className={LED_VALUES}>
        {row.values.map((value, i) => {
          // Egalite en tete : toutes les colonnes qui portent la meilleure
          // valeur sont marquees, pas seulement la premiere trouvee.
          const best = row.bestIndex === null ? null : row.values[row.bestIndex]
          const winner = best !== null && value === best && row.bestIndex !== null
          return (
            <div
              key={i}
              className={`flex min-w-0 items-center justify-end gap-1.5 px-2 py-1 md:px-3 ${
                winner ? "bg-uncommon/15" : ""
              }`}
            >
              {winner && <Star className="size-2.5 shrink-0 fill-current text-uncommon-dark dark:text-uncommon" aria-hidden />}
              <span
                className={`truncate text-sm tabular-nums ${
                  winner ? "font-semibold text-uncommon-dark dark:text-uncommon" : "text-foreground/80"
                }`}
              >
                {value === null ? "-" : `${formatStat(value)}${row.suffix}`}
              </span>
              {winner && <span className="sr-only"> ({t.colBest})</span>}
            </div>
          )
        })}

        {/* Meilleur : le nom, pour ne pas avoir a remonter lire l'en-tete. */}
        <div className="hidden min-w-0 items-center gap-1.5 px-3 text-sm text-foreground md:flex">
          {gap ? (
            <>
              <Swatch color={colors[gap.bestIndex]} />
              <span className="truncate">{labels[gap.bestIndex]}</span>
            </>
          ) : (
            <span className="text-muted-foreground">-</span>
          )}
        </div>
        <div
          className="hidden items-center justify-end px-1 text-xs tabular-nums text-muted-foreground md:flex"
          title={t.gapHint}
        >
          {gapText}
        </div>
      </div>
    </div>
  )
}

/**
 * Registre de stats : une colonne par arme, puis la meilleure et l'ecart qui la
 * separe de la plus faible, ligne par ligne.
 *
 * Les valeurs sont alignees a droite pour qu'on compare les chiffres a la
 * verticale ; la cellule gagnante est teintee, et les colonnes Meilleur / Ecart
 * repondent sans qu'on ait a diviser quoi que ce soit de tete.
 */
export function CompareLedger({ groups, names, colors, leaderByGroup, onlyDifferences = false }: CompareLedgerProps) {
  const t = useCompareT()
  const [tab, setTab] = useState<string | null>(null)
  const [query, setQuery] = useState("")

  // Deux colonnes sur la meme arme (deux builds) porteraient le meme nom : on
  // les numerote pour que Meilleur reste lisible.
  const labels = useMemo(
    () =>
      names.map((name, i) => {
        const base = name ?? `#${i + 1}`
        return names.filter((n) => n === name).length > 1 ? `${base} #${i + 1}` : base
      }),
    [names],
  )

  const needle = query.trim().toLowerCase()
  const visible = groups
    .filter((g) => tab === null || g.label === tab)
    .map((g) => ({
      ...g,
      rows: g.rows.filter(
        (r) =>
          (!onlyDifferences || !r.values.every((v) => v === r.values[0])) &&
          (!needle || r.label.toLowerCase().includes(needle)),
      ),
    }))
    .filter((g) => g.rows.length > 0)

  // Un onglet dont la categorie a disparu (arme retiree) ne doit pas laisser
  // un tableau vide sans explication.
  const activeTab = tab !== null && groups.some((g) => g.label === tab) ? tab : null

  return (
    <div style={ledgerVars(names.length)}>
      {/* Barre d'outils : categories et filtre texte. */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div role="tablist" className="flex max-w-full flex-wrap border border-border/50">
          {[{ label: null as string | null, text: t.allStats }, ...groups.map((g) => ({ label: g.label as string | null, text: g.label }))].map(
            (entry) => {
              const active = activeTab === entry.label
              return (
                <button
                  key={entry.label ?? "__all__"}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTab(entry.label)}
                  className={`px-3 py-1.5 text-xs font-medium transition-colors ${
                    active ? "bg-primary text-primary-foreground" : "text-foreground/70 hover:bg-muted hover:text-foreground"
                  }`}
                >
                  {entry.text}
                </button>
              )
            },
          )}
        </div>
        <label className="flex min-w-40 flex-1 items-center gap-2 border border-border/50 bg-muted/30 px-2.5 py-1.5 text-muted-foreground focus-within:border-primary sm:max-w-60 sm:flex-none">
          <Search className="size-3.5 shrink-0" aria-hidden />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.filterStats}
            className="min-w-0 flex-1 bg-transparent text-xs text-foreground outline-none placeholder:text-muted-foreground"
          />
        </label>
      </div>

      <div className="border border-border/50">
        {/* En-tete colle sous la navbar : l'identite des colonnes reste visible
            pendant tout le parcours de la liste. */}
        <div
          className={`sticky z-20 border-b border-border/50 bg-card px-3 py-2 text-[11px] font-bold uppercase tracking-wide text-muted-foreground md:items-center md:px-4 ${LED_ROW} ${CMP_STICKY_TOP}`}
        >
          <span className="hidden md:block">{t.colStat}</span>
          <div className={LED_VALUES}>
            {labels.map((label, i) => (
              <span key={i} className="flex min-w-0 items-center justify-end gap-1.5 px-2 md:px-3">
                <Swatch color={colors[i]} />
                <span className="truncate normal-case tracking-normal text-foreground">{label}</span>
              </span>
            ))}
            <span className="hidden px-3 md:block">{t.colBest}</span>
            <span className="hidden text-right md:block">{t.colGap}</span>
          </div>
        </div>

        {visible.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-muted-foreground">{t.noStatMatch}</p>
        ) : (
          visible.map((group) => {
            const leader = leaderByGroup[group.label]
            return (
              <section key={group.label}>
                <div className="flex items-center justify-between gap-2 border-b border-border/30 bg-muted/25 px-3 py-1.5 md:px-4">
                  <h3 className="font-burbank text-xs uppercase tracking-wider text-muted-foreground">{group.label}</h3>
                  {leader !== null && leader !== undefined && (
                    <span className="flex min-w-0 items-center gap-1.5 text-[10px] text-muted-foreground">
                      <Swatch color={colors[leader]} />
                      <span className="truncate">{labels[leader]}</span>
                    </span>
                  )}
                </div>
                {group.rows.map((row) => (
                  <Row key={row.key} row={row} labels={labels} colors={colors} />
                ))}
              </section>
            )
          })
        )}
      </div>
    </div>
  )
}
