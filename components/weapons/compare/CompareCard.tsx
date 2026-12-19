"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { ChevronDown, Copy, ExternalLink, Pencil, Plus, Repeat, X } from "lucide-react"
import { AssetImage } from "@/components/ui/asset-image"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { weaponIcon } from "@/lib/cdn"
import { RARITY_TEXT } from "@/lib/constants"
import { WeaponPicker } from "./WeaponPicker"
import { HeroLoadoutStrip } from "./HeroLoadoutStrip"
import { PerkGlyph } from "./PerkGlyph"
import { fmt, useCompareT } from "@/lib/compare/i18n"
import { compareEditHref } from "@/lib/compare/editLink"
import type { CompareSlotState, WeaponRef } from "@/lib/compare/useCompareSlot"
import { extractStatLabel, splitPerkSlots } from "@/lib/perks"

interface CompareCardProps {
  slot: CompareSlotState
  color: string
  locale: string
  onPick: (ref: WeaponRef) => void
  onClear: () => void
  // Ouvre le tiroir des loadouts pour cette colonne.
  onOpenLoadout: () => void
  removable?: boolean
  // Vrai tant qu'une colonne precedente est vide : le store compacte les
  // entrees par ordre de remplissage, donc remplir la 3e avant la 2e fait
  // apparaitre l'arme dans la mauvaise colonne au rechargement de la page.
  locked?: boolean
  // Colonne au meilleur score du verdict : badge "Meilleur" sur la carte.
  isBest?: boolean
  // Score du verdict (0..100) et categories que la colonne domine, sous forme
  // de phrase deja formatee. Absents tant qu'il n'y a rien a departager.
  score?: number | null
  leadsText?: string
  // Editeur de build ouvert sous les cartes pour cette colonne, et ouverture
  // de cet editeur (sur un slot precis quand on clique une pastille de perk).
  editing?: boolean
  onEdit?: (perkSlot?: number) => void
  // Copie ce build dans la premiere colonne libre ; absent quand il n'y en a plus.
  onDuplicate?: () => void
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="truncate text-sm font-medium capitalize text-foreground">{value}</p>
    </div>
  )
}

/**
 * Carte d'une colonne du comparateur : score, build, heros, perks et actions.
 *
 * Tout ce qui se regle sur la colonne est ici et visible en permanence : le
 * changement d'arme et l'edition des perks etaient auparavant une icone
 * cachee au survol et un lien vers la fiche, que personne ne trouvait.
 */
export function CompareCard({
  slot,
  color,
  locale,
  onPick,
  onClear,
  onOpenLoadout,
  removable,
  locked,
  isBest,
  score,
  leadsText,
  editing,
  onEdit,
  onDuplicate,
}: CompareCardProps) {
  const t = useCompareT()
  const [pickerOpen, setPickerOpen] = useState(false)
  const { weapon } = slot
  const buildSlots = useMemo(() => splitPerkSlots(weapon?.perkSlots ?? []).buildSlots, [weapon])

  if (!weapon) {
    return (
      <>
        <button
          type="button"
          onClick={() => setPickerOpen(true)}
          disabled={slot.loading || locked}
          className="row-span-6 mb-3 flex min-h-32 w-full flex-col items-center justify-center gap-1.5 border border-dashed border-border/60 p-4 transition-colors hover:border-primary/50 hover:bg-muted/30 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {slot.loading ? (
            <div className="size-5 animate-spin rounded-full border-2 border-border border-t-primary" />
          ) : locked ? (
            <span className="text-xs leading-tight text-muted-foreground">{t.fillPrevious}</span>
          ) : (
            <>
              <Plus className="size-5 text-muted-foreground" />
              <span className="text-xs leading-tight text-muted-foreground">
                {slot.error ? t.notFoundPick : t.addWeapon}
              </span>
            </>
          )}
        </button>
        <WeaponPicker open={pickerOpen} onOpenChange={setPickerOpen} onSelect={onPick} />
      </>
    )
  }

  const isRanged = weapon.type === "ranged"
  const rarityColor = RARITY_TEXT[weapon.rarity] ?? "text-muted-foreground"
  const filled = buildSlots.filter((s) => slot.selectedPerks[s.slot]).length
  // Nom du loadout : celui de la liste, un loadout recu par lien, ou l'actif.
  const loadoutName = slot.loadout?.name ?? slot.hero?.name ?? t.heroCustom
  const followsActive = !slot.loadoutId && !slot.hero

  return (
    <div
      // Une ligne de la grille de la page par bloc (identite, verdict, build,
      // heros, perks, actions) : les blocs de meme nom s'alignent d'une carte a
      // l'autre quelle que soit leur hauteur propre (une rangee de heros qui
      // passe a la ligne, une phrase de verdict plus longue).
      className={`relative row-span-6 mb-3 grid grid-rows-subgrid gap-y-0 border bg-card/40 ${
        editing ? "border-primary bg-primary/10" : isBest ? "border-uncommon/60" : "border-border/50"
      }`}
    >
      {/* Barre de couleur : c'est elle qu'on retrouve dans l'en-tete du
          tableau et sur le radar, donc le lien entre une carte et ses valeurs. */}
      <div className="absolute inset-x-0 top-0 h-0.5" style={{ backgroundColor: color }} aria-hidden />

      {/* Identite + score */}
      <div className="flex items-start gap-3 border-b border-border/50 px-4 pb-3 pt-4">
        <AssetImage
          src={weaponIcon(weapon.icon, isRanged ? "weapons-ranged" : "weapons-melee")}
          alt={weapon.name}
          className="size-12 shrink-0 object-contain"
        />
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 font-burbank text-base uppercase leading-tight text-foreground">{weapon.name}</p>
          <p className="mt-0.5 truncate text-[11px] capitalize text-muted-foreground">
            <span className={`font-medium ${rarityColor}`}>{weapon.rarity}</span>
            {" · "}
            {isRanged ? t.weaponTypeRanged : t.weaponTypeMelee}
            {" · "}
            {weapon.category}
          </p>
        </div>
        <div className={`flex shrink-0 flex-col items-end gap-1 ${removable ? "pr-4" : ""}`}>
          <span
            className={`font-burbank text-3xl leading-none tabular-nums ${isBest ? "text-uncommon" : "text-foreground"}`}
          >
            {score ?? "-"}
          </span>
          {isBest ? (
            <span className="bg-uncommon px-1.5 py-0.5 text-[10px] font-bold uppercase leading-none tracking-wide text-background">
              {t.bestBadge}
            </span>
          ) : (
            <span className="text-[10px] uppercase tracking-wide text-muted-foreground">{t.score}</span>
          )}
        </div>
      </div>

      {removable && (
        <button
          type="button"
          onClick={onClear}
          title={t.removeWeapon}
          aria-label={fmt(t.removeNamed, { name: weapon.name })}
          className="absolute right-1.5 top-2 p-0.5 text-muted-foreground transition-colors hover:text-foreground"
        >
          <X className="size-3.5" />
        </button>
      )}

      <p className="border-b border-border/30 px-4 py-1.5 text-[11px] text-muted-foreground">{leadsText ?? "\u00a0"}</p>

      {/* Build */}
      <div className="grid grid-cols-4 gap-3 border-b border-border/30 px-4 py-3">
        <Field label={t.fieldTier} value={`T${slot.tier}`} />
        <Field label={t.fieldMaterial} value={slot.hasSplit ? slot.material : "-"} />
        <Field label={t.fieldLevel} value={String(slot.level)} />
        <Field label={t.offensiveShort} value={String(slot.offensive)} />
      </div>

      {/* Heros : le loadout de la colonne, et un seul bouton pour en changer. */}
      <div className="border-b border-border/30 px-4 py-3">
        <p className="mb-2 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">{t.heroLoadoutLabel}</p>
        <button
          type="button"
          onClick={onOpenLoadout}
          aria-label={fmt(t.loadoutPickerAria, { name: loadoutName })}
          className="flex w-full items-center justify-between gap-2 border border-border/60 bg-muted/30 px-2.5 py-1.5 text-left text-xs font-medium text-foreground transition-colors hover:border-primary/50 hover:bg-muted/50"
        >
          <span className="flex min-w-0 items-center gap-2">
            <span className="size-2 shrink-0" style={{ backgroundColor: color }} aria-hidden />
            <span className="truncate">{loadoutName}</span>
            {followsActive && <span className="shrink-0 text-[10px] font-normal text-muted-foreground">{t.loadoutActive}</span>}
          </span>
          <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
        </button>
        <div className="mt-2">
          <HeroLoadoutStrip hero={slot.hero} align="start" source={slot.loadout ?? undefined} />
        </div>
      </div>

      {/* Perks : une pastille par slot, cliquable pour l'editer. */}
      <div className="px-4 py-3">
        <p className="mb-2 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
          {fmt(t.perksOf, { filled, total: buildSlots.length })}
        </p>
        <div className="flex flex-wrap gap-1.5">
          {buildSlots.map((s, index) => {
            const perk = slot.selectedPerks[s.slot] ?? null
            if (!perk) {
              return (
                <button
                  key={s.slot}
                  type="button"
                  onClick={() => onEdit?.(s.slot)}
                  title={fmt(t.addPerk, { n: index + 1 })}
                  aria-label={fmt(t.addPerk, { n: index + 1 })}
                  className="flex size-8 items-center justify-center border border-dashed border-border/70 text-muted-foreground transition-colors hover:border-primary/60 hover:text-foreground"
                >
                  <Plus className="size-3" />
                </button>
              )
            }
            const label = extractStatLabel(perk)
            return (
              <Tooltip key={s.slot}>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={() => onEdit?.(s.slot)}
                    aria-label={label}
                    className="flex size-8 items-center justify-center border border-primary/60 bg-primary/20 text-foreground transition-colors hover:bg-primary/35"
                  >
                    <PerkGlyph perk={perk} className="size-4" />
                  </button>
                </TooltipTrigger>
                <TooltipContent side="top" className="max-w-64 bg-popover text-popover-foreground">
                  <p className="text-xs font-semibold capitalize">{label}</p>
                  <p className="text-xs text-muted-foreground">{perk.description}</p>
                </TooltipContent>
              </Tooltip>
            )
          })}
        </div>
      </div>

      {/* Actions toujours visibles : un controle qui n'apparait qu'au survol
          est introuvable, et inatteignable au doigt. */}
      <div className="flex flex-col justify-end gap-2 px-4 pb-3 pt-1">
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setPickerOpen(true)}
            aria-label={fmt(t.changeNamed, { name: weapon.name })}
            className="flex items-center justify-center gap-1.5 border border-border/70 px-2 py-2 text-xs font-medium text-foreground transition-colors hover:border-primary/50 hover:bg-muted/40"
          >
            <Repeat className="size-3.5 shrink-0" />
            <span className="truncate">{t.changeWeapon}</span>
          </button>
          <button
            type="button"
            onClick={() => onEdit?.()}
            aria-expanded={editing}
            className={`flex items-center justify-center gap-1.5 border border-primary px-2 py-2 text-xs font-medium text-foreground transition-colors ${
              editing ? "bg-primary/40" : "bg-primary/25 hover:bg-primary/40"
            }`}
          >
            <Pencil className="size-3.5 shrink-0" />
            <span className="truncate">{t.editPerks}</span>
          </button>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
          <button
            type="button"
            onClick={onDuplicate}
            disabled={!onDuplicate}
            title={onDuplicate ? undefined : t.duplicateFull}
            className="inline-flex items-center gap-1 text-[11px] text-muted-foreground underline underline-offset-2 hover:text-foreground disabled:cursor-not-allowed disabled:no-underline disabled:opacity-50"
          >
            <Copy className="size-3 shrink-0" />
            {t.duplicateBuild}
          </button>
          <Link
            href={compareEditHref(
              locale,
              { type: weapon.type, slug: weapon.slug },
              {
                tier: slot.tier,
                ...(slot.hasSplit && { material: slot.material }),
                ...(slot.level > 0 && { level: slot.level }),
                ...(slot.offensiveOverride !== undefined && { offensive: slot.offensiveOverride }),
                ...(slot.hero && { hero: slot.hero }),
                perkIds: Object.entries(slot.selectedPerks).reduce<string[]>((acc, [s, perk]) => {
                  if (perk) acc[Number(s)] = perk.perkId
                  return acc
                }, []),
              },
            )}
            className="inline-flex items-center gap-1 text-[11px] text-muted-foreground underline underline-offset-2 hover:text-foreground"
          >
            <ExternalLink className="size-3 shrink-0" />
            {t.openWeaponPage}
          </Link>
        </div>
      </div>

      <WeaponPicker open={pickerOpen} onOpenChange={setPickerOpen} onSelect={onPick} />
    </div>
  )
}
