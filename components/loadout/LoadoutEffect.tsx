"use client"

import { useMemo, useState } from "react"
import { Repeat, Star } from "lucide-react"
import { HeroFaces } from "@/components/loadout/LoadoutList"
import { AssetImage } from "@/components/ui/asset-image"
import { WeaponPicker } from "@/components/weapons/compare/WeaponPicker"
import { useMounted } from "@/hooks/use-mounted"
import { trackEvent } from "@/lib/analytics"
import { weaponIcon } from "@/lib/cdn"
import { heroFromSlots } from "@/lib/compare/hero"
import { useCompare, type CompareEntry } from "@/lib/compare/store"
import { useCompareEntries } from "@/lib/compare/useCompareEntries"
import type { WeaponRef } from "@/lib/compare/useCompareSlot"
import { formatStat } from "@/lib/format"
import { isEmptyLoadout } from "@/lib/loadout/library"
import { useLoadout } from "@/lib/loadout/store"

// Chaque loadout coute deux calculs (avec et sans heros) : au-dela, on borne
// pour rester loin de la limite des calculateurs.
const MAX_ROWS = 8

/**
 * Ce que chaque loadout apporte a UNE arme.
 *
 * Les perks de heros ne s'appliquent qu'a leur type (distance ou melee) et a
 * leur categorie : le meme loadout peut beaucoup donner a un fusil d'assaut et
 * rien a une epee. Cette vue repond a "quelle equipe pour cette arme ?" sans
 * passer par le comparateur. Les chiffres sont ceux du comparateur : meme
 * calcul, ligne "DPS added by hero".
 *
 * Le build de depart est celui de la premiere colonne du comparateur, s'il y
 * en a une ; sinon l'arme choisie sans perk.
 */
export function LoadoutEffect() {
  const mounted = useMounted()
  const loadouts = useLoadout((s) => s.loadouts)
  const offensive = useLoadout((s) => s.offensive)
  const compareEntries = useCompare((s) => s.entries)

  const [picked, setPicked] = useState<WeaponRef | null>(null)
  const [pickerOpen, setPickerOpen] = useState(false)

  // Arme et build : le choix de l'utilisateur, sinon la premiere colonne du comparateur.
  const seed: CompareEntry | undefined = mounted ? compareEntries[0] : undefined
  const ref = picked ?? seed?.ref ?? null
  const baseInit = !picked && seed ? seed.init : {}

  const rows = useMemo(() => loadouts.slice(0, MAX_ROWS), [loadouts])
  const entries: CompareEntry[] = useMemo(
    () =>
      ref
        ? rows.map((l) => ({
            ref,
            // Pas de heros du tout : l'entree n'a ni `hero` ni loadout de repli, donc le calcul est celui de l'arme nue.
            init: { ...baseInit, hero: undefined, loadoutId: undefined, ...(isEmptyLoadout(l) ? {} : { hero: heroFromSlots(l.name, l) }) },
          }))
        : [],
    // baseInit est derive de seed/picked : les suivre suffit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ref?.slug, ref?.type, rows, seed],
  )

  const { resolved, loading } = useCompareEntries(entries, undefined, ref !== null, offensive)

  const gains = resolved.map((r) => (r.stats as { heroDpsGain?: number } | null)?.heroDpsGain ?? 0)
  const bestGain = Math.max(0, ...gains)
  const weapon = resolved.find((r) => r.weapon)?.weapon ?? null

  return (
    <section className="flex flex-col gap-4 border border-border/50 bg-card/30 p-4 md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h2 className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
            What each loadout adds to a weapon
          </h2>
          <p className="max-w-2xl text-xs text-muted-foreground">
            Hero perks only apply to their weapon type and category, so the same team can add a lot to an assault rifle and
            nothing to a sword. Same numbers as the weapon compare.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setPickerOpen(true)}
          className="flex items-center gap-2 border border-primary/60 bg-card px-3 py-2 text-sm font-semibold text-foreground transition-colors hover:bg-primary/10"
        >
          {weapon && (
            <AssetImage
              src={weaponIcon(weapon.icon, weapon.type === "ranged" ? "weapons-ranged" : "weapons-melee")}
              alt=""
              className="size-6 object-contain"
            />
          )}
          <span>{weapon ? weapon.name : ref ? "Loading..." : "Pick a weapon"}</span>
          <Repeat className="size-3.5 text-muted-foreground" aria-hidden />
        </button>
      </div>

      {!ref ? (
        <p className="border border-dashed border-border/60 px-4 py-8 text-center text-sm text-muted-foreground">
          Pick a weapon to see how much DPS each of your loadouts adds to it.
        </p>
      ) : (
        <div className="border border-border/50">
          <div className="grid grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)] gap-2 border-b border-border/50 bg-card px-3 py-2 text-[10px] font-bold uppercase tracking-wide text-muted-foreground md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.4fr)]">
            <span>Loadout</span>
            <span className="text-right">DPS added by heroes</span>
            <span className="text-right">DPS (with crit)</span>
            <span className="hidden md:block" />
          </div>
          {rows.map((loadout, i) => {
            const stats = resolved[i]?.stats ?? null
            const gain = gains[i] ?? 0
            const isBest = bestGain > 0 && gain === bestGain
            const percent = (stats as { heroDpsGainPercent?: number } | null)?.heroDpsGainPercent
            return (
              <div
                key={loadout.id}
                className={`grid grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)] items-center gap-2 border-b border-border/30 px-3 py-2.5 last:border-b-0 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.4fr)] ${
                  isBest ? "bg-uncommon/10" : ""
                }`}
              >
                <div className="flex min-w-0 flex-col gap-1">
                  <span className="truncate text-sm font-semibold text-foreground">{loadout.name}</span>
                  <HeroFaces loadout={loadout} size="sm" />
                </div>
                <span
                  className={`flex items-center justify-end gap-1.5 text-sm tabular-nums ${
                    isBest ? "font-semibold text-uncommon-dark dark:text-uncommon" : "text-foreground/80"
                  }`}
                >
                  {isBest && <Star className="size-3 fill-current" aria-hidden />}
                  {loading && !stats ? "…" : isEmptyLoadout(loadout) ? "—" : `+${formatStat(gain)}`}
                  {percent !== undefined && gain > 0 && (
                    <span className="hidden text-[11px] text-muted-foreground sm:inline">({formatStat(percent)}%)</span>
                  )}
                </span>
                <span className="text-right text-sm tabular-nums text-foreground/80">
                  {stats ? formatStat((stats as { avgDps: number }).avgDps) : "…"}
                </span>
                <div className="hidden h-1.5 bg-border/30 md:block" aria-hidden>
                  <div
                    className="h-full bg-uncommon transition-[width] duration-300"
                    style={{ width: `${bestGain > 0 ? Math.round((gain / bestGain) * 100) : 0}%`, opacity: isBest ? 1 : 0.5 }}
                  />
                </div>
              </div>
            )
          })}
        </div>
      )}
      {loadouts.length > MAX_ROWS && (
        <p className="text-[11px] text-muted-foreground">Showing the first {MAX_ROWS} of {loadouts.length} loadouts.</p>
      )}

      <WeaponPicker
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        onSelect={(next) => {
          setPicked(next)
          trackEvent("loadout_effect_view", { item_type: next.type })
        }}
      />
    </section>
  )
}
