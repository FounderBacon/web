"use client"

import { useState, type ReactNode } from "react"
import { Plus, X } from "lucide-react"
import { HeroPickerPanel } from "@/components/loadout/HeroPickerDialog"
import { ColumnChips } from "@/components/loadout/LoadoutList"
import { LoadoutBonusesPanel } from "@/components/loadout/LoadoutBonusesPanel"
import { TeamPerkPicker } from "@/components/loadout/TeamPerkPicker"
import { AssetImage } from "@/components/ui/asset-image"
import { teamPerkIcon } from "@/lib/cdn"
import { RARITY_BORDER, RARITY_TEXT } from "@/lib/constants"
import type { NamedLoadout } from "@/lib/loadout/library"
import { useLoadout, type LoadoutHeroSlot, type LoadoutTeamPerk } from "@/lib/loadout/store"

type Picking = { kind: "commander" } | { kind: "support"; index: number } | null

interface LoadoutEditorProps {
  loadout: NamedLoadout
  // Colonnes du comparateur qui utilisent ce loadout.
  columns: number[]
  // Drawer : tuiles serrees, sans panneau de bonus.
  compact?: boolean
  onPatch: (patch: Partial<Pick<NamedLoadout, "name" | "commander" | "support" | "teamPerks">>) => void
  // Boutons d'en-tete propres a la surface (partage, capture...).
  actions?: ReactNode
}

function SectionLabel({ children }: { children: ReactNode }) {
  return <h3 className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{children}</h3>
}

/** Tuile d'un heros : portrait, nom et perk. Vide, c'est un "+" qui ouvre le choix. */
function HeroTile({
  slot,
  label,
  active,
  compact,
  wide = false,
  onPick,
  onClear,
}: {
  slot: LoadoutHeroSlot | null
  label: string
  active: boolean
  compact: boolean
  // Tuile du commandant sur la page : portrait a gauche, texte a droite, au lieu d'un carre pleine largeur.
  wide?: boolean
  onPick: () => void
  onClear: () => void
}) {
  if (!slot) {
    return (
      <button
        type="button"
        onClick={onPick}
        aria-label={`Add hero to ${label}`}
        className={`flex w-full flex-col items-center justify-center gap-1 border border-dashed p-2 text-muted-foreground transition-colors hover:border-primary/60 hover:text-foreground ${
          active ? "border-primary bg-primary/15 text-foreground" : "border-border/70 bg-card/20"
        } ${compact ? "min-h-24" : "min-h-28 sm:min-h-36"}`}
      >
        <Plus className="size-4" />
        <span className="text-[10px] font-semibold uppercase tracking-wide">{label}</span>
        <span className="text-[11px]">{active ? "Choose below" : "Add hero"}</span>
      </button>
    )
  }

  const accent = RARITY_BORDER[slot.rarity] ?? "border-l-border"
  return (
    <div
      className={`group relative flex flex-col gap-2 border border-l-2 ${accent} p-2 ${
        active ? "border-primary bg-primary/15" : "border-border/50 bg-card/40"
      }`}
    >
      <button
        type="button"
        onClick={onPick}
        className={wide ? "flex items-start gap-3 text-left" : "flex flex-col gap-1.5 text-left"}
        title={slot.perkDescription}
      >
        <span
          className={`relative block shrink-0 overflow-hidden border border-border/50 bg-muted/30 ${
            wide ? "size-20" : `aspect-square w-full ${compact ? "max-w-14" : ""}`
          }`}
        >
          <AssetImage src={slot.heroIconUrl} alt={slot.heroName} className="absolute inset-0 size-full object-cover" />
        </span>
        <span className="flex min-w-0 flex-col gap-1">
          <span className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground">{label}</span>
          <span className="truncate text-xs font-semibold text-foreground">{slot.heroName}</span>
          <span className={`text-[10px] capitalize ${RARITY_TEXT[slot.rarity] ?? "text-muted-foreground"}`}>{slot.rarity}</span>
          {!compact && <span className="line-clamp-3 text-[11px] leading-snug text-muted-foreground">{slot.perkDescription}</span>}
        </span>
      </button>
      <button
        type="button"
        onClick={onClear}
        aria-label={`Remove ${slot.heroName}`}
        className="absolute right-1 top-1 flex size-5 items-center justify-center text-muted-foreground opacity-100 transition-opacity hover:text-foreground md:opacity-0 md:group-hover:opacity-100"
      >
        <X className="size-3.5" />
      </button>
    </div>
  )
}

// L'offensive est une valeur du compte : meme champ pour tous les loadouts.
function OffensiveInput() {
  const offensive = useLoadout((s) => s.offensive)
  const setOffensive = useLoadout((s) => s.setOffensive)
  const [draft, setDraft] = useState<string | null>(null)

  function commit(raw: string) {
    setDraft(null)
    setOffensive(Math.max(0, parseInt(raw, 10) || 0))
  }

  return (
    <input
      type="number"
      min={0}
      value={draft ?? String(offensive)}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={(e) => commit(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === "Enter") commit((e.target as HTMLInputElement).value)
      }}
      aria-label="F.O.R.T. offensive"
      className="w-24 border border-border/50 bg-muted/60 px-2 py-2 text-center text-base font-semibold tabular-nums text-foreground outline-none transition-colors focus:border-primary focus:bg-primary/10"
    />
  )
}

/**
 * Editeur d'un loadout : equipe, perk d'equipe, F.O.R.T.
 *
 * Le choix d'un heros se fait en ligne, sous les tuiles : l'equipe reste a
 * l'ecran pendant qu'on cherche, ce que la modale d'avant ne permettait pas.
 * Meme composant sur la page complete et dans le drawer, seule la densite change.
 */
export function LoadoutEditor({ loadout, columns, compact = false, onPatch, actions }: LoadoutEditorProps) {
  const offensive = useLoadout((s) => s.offensive)
  const [picking, setPicking] = useState<Picking>(null)
  const [teamOpen, setTeamOpen] = useState(false)

  const isPicking = (kind: "commander" | "support", index = 0) =>
    picking?.kind === kind && (kind === "commander" || (picking.kind === "support" && picking.index === index))

  function setSupport(index: number, slot: LoadoutHeroSlot | null) {
    onPatch({ support: loadout.support.map((s, i) => (i === index ? slot : s)) })
  }

  function toggleTeamPerk(perk: LoadoutTeamPerk) {
    onPatch({ teamPerks: loadout.teamPerks[0]?.perkId === perk.perkId ? [] : [perk] })
  }

  const teamPerk = loadout.teamPerks[0]

  return (
    <div className={`flex flex-col ${compact ? "gap-4" : "gap-6"}`}>
      {/* En-tete : nom modifiable, colonnes qui l'utilisent, actions. */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <input
            // Une autre cle repart de la valeur du loadout choisi.
            key={loadout.id}
            defaultValue={loadout.name}
            maxLength={60}
            aria-label="Loadout name"
            onBlur={(e) => {
              const next = e.target.value.trim()
              if (!next) e.target.value = loadout.name
              else if (next !== loadout.name) onPatch({ name: next })
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") (e.target as HTMLInputElement).blur()
            }}
            className={`min-w-0 border border-transparent bg-transparent font-burbank uppercase text-foreground outline-none transition-colors hover:border-border/60 focus:border-primary focus:bg-primary/10 ${
              compact ? "w-44 text-xl" : "w-64 text-3xl"
            }`}
          />
          <ColumnChips columns={columns} prefix="Used in " />
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>

      {/* Equipe */}
      <section className="flex flex-col gap-2">
        <SectionLabel>Squad</SectionLabel>
        <p className="text-[11px] text-muted-foreground">
          The commander gives its commander perk. Each support hero gives its standard perk.
        </p>
        <div className={compact ? "flex flex-col gap-2" : "grid gap-3 md:grid-cols-[minmax(0,260px)_minmax(0,1fr)]"}>
          <div>
            <HeroTile
              slot={loadout.commander}
              label="Commander"
              active={isPicking("commander")}
              compact={compact}
              wide={!compact}
              onPick={() => setPicking(isPicking("commander") ? null : { kind: "commander" })}
              onClear={() => onPatch({ commander: null })}
            />
          </div>
          <div className={compact ? "grid grid-cols-5 gap-1.5" : "grid grid-cols-2 gap-2 sm:grid-cols-3"}>
            {loadout.support.map((slot, i) => (
              <HeroTile
                key={i}
                slot={slot}
                label={compact ? `S${i + 1}` : `Support ${i + 1}`}
                active={isPicking("support", i)}
                compact={compact}
                onPick={() => setPicking(isPicking("support", i) ? null : { kind: "support", index: i })}
                onClear={() => setSupport(i, null)}
              />
            ))}
          </div>
        </div>

        {picking && (
          <div className="border border-primary/60 bg-card/60">
            <div className="flex items-center justify-between border-b border-border/50 px-3 py-2">
              <p className="text-[11px] font-bold uppercase tracking-widest text-foreground">
                {picking.kind === "commander" ? "Choose commander" : `Choose support hero · slot ${picking.index + 1}`}
              </p>
              <button
                type="button"
                onClick={() => setPicking(null)}
                aria-label="Close hero picker"
                className="text-muted-foreground transition-colors hover:text-foreground"
              >
                <X className="size-4" />
              </button>
            </div>
            <HeroPickerPanel
              // Un autre slot repart d'une recherche vierge.
              key={picking.kind === "commander" ? "commander" : `support-${picking.index}`}
              active
              compact={compact}
              slotKind={picking.kind}
              onSelect={(slot) => (picking.kind === "commander" ? onPatch({ commander: slot }) : setSupport(picking.index, slot))}
              onDone={() => setPicking(null)}
            />
          </div>
        )}
      </section>

      {/* Perk d'equipe + F.O.R.T. */}
      <div className={compact ? "flex flex-col gap-4" : "grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,320px)]"}>
        <section className="flex flex-col gap-2">
          <SectionLabel>Team perk · pick one</SectionLabel>
          <div className="flex items-center gap-3 border border-border/50 bg-card/40 px-3 py-2.5">
            {teamPerk ? (
              <>
                <span className="relative size-9 shrink-0 overflow-hidden border border-border/50 bg-muted/30">
                  <AssetImage src={teamPerkIcon(teamPerk.name)} alt="" className="absolute inset-0 size-full object-contain p-1" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-foreground">{teamPerk.name}</span>
                  <span className="block truncate text-[11px] text-muted-foreground">{teamPerk.requirements}</span>
                </span>
              </>
            ) : (
              <span className="flex-1 text-sm text-muted-foreground">No team perk</span>
            )}
            <button
              type="button"
              onClick={() => setTeamOpen((v) => !v)}
              aria-expanded={teamOpen}
              className="shrink-0 border border-border/60 px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:border-primary/50"
            >
              {teamOpen ? "Close" : teamPerk ? "Change" : "Choose"}
            </button>
          </div>
          {teamOpen && (
            <div className="max-h-72 overflow-y-auto">
              <TeamPerkPicker selected={loadout.teamPerks} onToggle={toggleTeamPerk} />
            </div>
          )}
        </section>

        <section className="flex flex-col gap-2">
          <SectionLabel>F.O.R.T. offensive</SectionLabel>
          <div className="flex items-center gap-3 border border-border/50 bg-card/40 px-3 py-2.5">
            <p className="flex-1 text-[11px] leading-snug text-muted-foreground">
              Offense bonus of your account, shared by every loadout. It applies to every compare column unless one sets its own.
            </p>
            <OffensiveInput />
          </div>
        </section>
      </div>

      {!compact && (
        <LoadoutBonusesPanel
          commander={loadout.commander}
          support={loadout.support}
          teamPerks={loadout.teamPerks}
          offensive={offensive}
        />
      )}
    </div>
  )
}
