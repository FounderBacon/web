"use client"

import { useMemo, useState } from "react"
import { RotateCcw, Search, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { PerkTierSlider } from "@/components/weapons/EffectsColumn"
import { RARITY_TEXT } from "@/lib/constants"
import { fmt, useCompareT } from "@/lib/compare/i18n"
import type { CompareSlotState } from "@/lib/compare/useCompareSlot"
import { extractStatLabel, groupPerks, splitPerkSlots } from "@/lib/perks"
import { isTierSplit, type Perk, type TierEntry } from "@/lib/types/weapon"

interface CompareBuildEditorProps {
  slot: CompareSlotState
  // Numero de colonne affiche (1-based) et sa couleur de serie.
  column: number
  // Slot de perk a afficher d'emblee ; sinon le premier.
  initialSlot?: number
  color: string
  onClose: () => void
}

const SHORT_TIER: Record<string, string> = {
  copper: "Copper",
  silver: "Silver",
  malachite: "Mala.",
  obsidian: "Obsi.",
  shadowshard: "Shadow.",
  brightcore: "Bright.",
  sunbeam: "Sun.",
}

/**
 * Editeur de build d'une colonne, affiche sous les cartes : tier, materiau,
 * level et perks sans quitter la comparaison.
 *
 * Il reutilise ce que la fiche d'arme fait deja : perks groupes par stat
 * (`groupPerks`) et slider segmente du tier (`PerkTierSlider`). Seule la
 * disposition change — une liste de slots a gauche, le choix du slot actif a
 * droite — pour que six perks se reglent sans defiler.
 */
export function CompareBuildEditor({ slot, column, color, initialSlot, onClose }: CompareBuildEditorProps) {
  const t = useCompareT()
  const { weapon } = slot
  const buildSlots = useMemo(() => splitPerkSlots(weapon?.perkSlots ?? []).buildSlots, [weapon])
  const [activeSlot, setActiveSlot] = useState<number | null>(initialSlot ?? null)
  const [query, setQuery] = useState("")

  if (!weapon) return null

  const current = buildSlots.find((s) => s.slot === activeSlot) ?? buildSlots[0] ?? null
  const hasPerks = Object.values(slot.selectedPerks).some(Boolean)

  const tierKeys = Object.keys(weapon.tiers)
  const entry: TierEntry | undefined = weapon.tiers[slot.tier]
  const activeTd = entry ? (isTierSplit(entry) ? entry[slot.material] : entry) : null
  const levelMin = activeTd?.levelRange?.min ?? 1
  const levelMax = activeTd?.levelRange?.max ?? 50

  return (
    <section
      aria-label={`${t.editorTitle}: ${weapon.name}`}
      className="relative border border-b-0 border-border/50 bg-card/40"
    >
      <div className="absolute inset-x-0 top-0 h-0.5" style={{ backgroundColor: color }} aria-hidden />

      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/50 bg-card px-4 py-2.5">
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
          <p className="font-burbank text-sm uppercase tracking-wider text-foreground">
            {t.editorTitle} <span className="text-muted-foreground">·</span> {weapon.name}
          </p>
          <span className="border border-border/50 px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-muted-foreground">
            {fmt(t.editorColumn, { n: column })}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <Button size="xs" variant="ghost" onClick={slot.resetPerks} disabled={!hasPerks} className="text-muted-foreground">
            <RotateCcw className="size-3" />
            {t.resetBuild}
          </Button>
          <Button size="xs" onClick={onClose}>
            {t.done}
          </Button>
        </div>
      </div>

      {/* Reglages de base : tier, materiau, level. */}
      <div className="flex flex-wrap items-end gap-x-6 gap-y-3 border-b border-border/50 px-4 py-3">
        <Field label={t.fieldTier}>
          <div className="flex gap-1">
            {tierKeys.map((key) => {
              const e: TierEntry | undefined = weapon.tiers[key]
              const td = e ? (isTierSplit(e) ? e[slot.material] : e) : null
              const label = td?.displayTier ? (SHORT_TIER[td.displayTier.toLowerCase()] ?? td.displayTier) : `T${key}`
              return (
                <ChoiceButton key={key} active={slot.tier === key} onClick={() => slot.setTier(key)}>
                  {label}
                </ChoiceButton>
              )
            })}
          </div>
        </Field>

        {slot.hasSplit && (
          <Field label={t.fieldMaterial}>
            <div className="flex gap-1">
              {(["ore", "crystal"] as const).map((m) => (
                <ChoiceButton key={m} active={slot.material === m} onClick={() => slot.setMaterial(m)}>
                  {m}
                </ChoiceButton>
              ))}
            </div>
          </Field>
        )}

        <Field label={t.fieldLevel}>
          <LevelInput value={slot.level} min={levelMin} max={levelMax} onCommit={slot.setLevel} />
        </Field>
      </div>

      {current && (
        <div className="grid md:grid-cols-[minmax(0,260px)_minmax(0,1fr)]">
          {/* Slots : un par ligne, le perk choisi et son tier d'un coup d'oeil. */}
          <ul className="divide-y divide-border/40 border-b border-border/50 md:border-b-0 md:border-r">
            {buildSlots.map((s, index) => {
              const selected = slot.selectedPerks[s.slot] ?? null
              const group = selected
                ? groupPerks(s.availablePerks).find((g) => g.tiers.some((p) => p.perkId === selected.perkId))
                : null
              const tierIndex = group && selected ? group.tiers.findIndex((p) => p.perkId === selected.perkId) : -1
              const isActive = s.slot === current.slot
              return (
                <li key={s.slot}>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveSlot(s.slot)
                      setQuery("")
                    }}
                    aria-current={isActive}
                    className={`flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-muted/40 ${
                      isActive ? "bg-primary/15" : ""
                    }`}
                  >
                    <span
                      className={`flex size-7 shrink-0 items-center justify-center text-xs font-bold tabular-nums ${
                        selected ? "bg-primary/20 text-foreground" : "border border-border/50 bg-card text-foreground"
                      }`}
                    >
                      {index + 1}
                    </span>
                    <span className="min-w-0 flex-1">
                      {selected ? (
                        <span className="block truncate text-sm font-semibold capitalize text-foreground">
                          {extractStatLabel(selected)}
                        </span>
                      ) : (
                        <span className="block text-sm italic text-muted-foreground">{t.slotEmpty}</span>
                      )}
                      <span className="block text-[11px] text-muted-foreground">
                        {fmt(t.slotUnlock, { level: s.unlockLevel })}
                      </span>
                    </span>
                    {tierIndex >= 0 && group && group.tiers.length > 1 && (
                      <span className="shrink-0 border border-border/50 px-1.5 py-0.5 text-[10px] font-bold uppercase tabular-nums text-foreground">
                        {fmt(t.perkTierN, { n: tierIndex + 1 })}
                      </span>
                    )}
                  </button>
                </li>
              )
            })}
          </ul>

          <PerkPicker
            key={current.slot}
            slotNumber={buildSlots.indexOf(current) + 1}
            perks={current.availablePerks}
            selected={slot.selectedPerks[current.slot] ?? null}
            onSelect={(perk) => slot.selectPerk(current.slot, perk)}
            query={query}
            onQueryChange={setQuery}
          />
        </div>
      )}
    </section>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-1 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
      {children}
    </div>
  )
}

function ChoiceButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`cursor-pointer border px-2.5 py-1.5 text-center text-xs font-semibold capitalize transition-colors ${
        active
          ? "border-primary bg-primary/20 text-foreground"
          : "border-border/50 bg-muted/60 text-foreground/60 hover:bg-muted hover:text-foreground"
      }`}
    >
      {children}
    </button>
  )
}

// Le level se valide a la sortie du champ ou sur Entree : valider a chaque
// frappe relancerait un calcul pour chaque chiffre tape.
function LevelInput({
  value,
  min,
  max,
  onCommit,
}: {
  value: number
  min: number
  max: number
  onCommit: (level: number) => void
}) {
  const [draft, setDraft] = useState<string | null>(null)

  function commit(raw: string) {
    const n = Math.max(min, Math.min(max, parseInt(raw, 10) || min))
    setDraft(null)
    if (n !== value) onCommit(n)
  }

  return (
    <input
      type="number"
      inputMode="numeric"
      min={min}
      max={max}
      value={draft ?? String(value)}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={(e) => commit(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === "Enter") commit((e.target as HTMLInputElement).value)
      }}
      className="w-20 border border-border/50 bg-muted/60 px-3 py-1.5 text-center text-xs font-semibold tabular-nums text-foreground outline-none transition-colors focus:border-primary focus:bg-primary/10"
    />
  )
}

function PerkPicker({
  slotNumber,
  perks,
  selected,
  onSelect,
  query,
  onQueryChange,
}: {
  slotNumber: number
  perks: Perk[]
  selected: Perk | null
  onSelect: (perk: Perk | null) => void
  query: string
  onQueryChange: (q: string) => void
}) {
  const t = useCompareT()
  const groups = useMemo(() => groupPerks(perks), [perks])
  const selectedGroup = selected ? groups.find((g) => g.tiers.some((p) => p.perkId === selected.perkId)) : undefined
  const selectedIndex = selectedGroup && selected ? selectedGroup.tiers.findIndex((p) => p.perkId === selected.perkId) : -1

  const needle = query.trim().toLowerCase()
  const visible = needle
    ? groups.filter((g) => extractStatLabel(g.tiers[0]).toLowerCase().includes(needle))
    : groups

  return (
    <div className="min-w-0 p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
          {fmt(t.slotN, { n: slotNumber })}
        </p>
        {selected && (
          <button
            type="button"
            onClick={() => onSelect(null)}
            className="inline-flex items-center gap-1 text-[11px] text-muted-foreground transition-colors hover:text-foreground"
          >
            <X className="size-3" />
            {t.clearSlot}
          </button>
        )}
      </div>

      {groups.length > 6 && (
        <label className="mb-2 flex items-center gap-2 border border-border/50 bg-muted/40 px-2.5 py-1.5 text-muted-foreground focus-within:border-primary">
          <Search className="size-3.5 shrink-0" aria-hidden />
          <input
            type="search"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder={t.perkSearch}
            className="min-w-0 flex-1 bg-transparent text-xs text-foreground outline-none placeholder:text-muted-foreground"
          />
        </label>
      )}

      {/* Meme regle que la fiche : un clic prend le premier tier du groupe, le
          slider regle ensuite le tier. */}
      <div className="max-h-64 space-y-0.5 overflow-y-auto">
        {visible.length === 0 ? (
          <p className="py-4 text-center text-xs text-muted-foreground">{t.perkNone}</p>
        ) : (
          visible.map((group) => {
            const isActive = group === selectedGroup
            return (
              <button
                key={group.name}
                type="button"
                onClick={() => onSelect(isActive ? null : group.tiers[Math.min(Math.max(selectedIndex, 0), group.tiers.length - 1)] ?? group.tiers[0])}
                aria-pressed={isActive}
                className={`flex w-full items-center px-2 py-1.5 text-left text-sm capitalize transition-colors ${
                  isActive
                    ? "bg-primary/20 font-medium text-foreground"
                    : "text-foreground/70 hover:bg-muted hover:text-foreground"
                }`}
              >
                <span className="truncate">{extractStatLabel(group.tiers[0])}</span>
              </button>
            )
          })
        )}
      </div>

      {selected && selectedGroup && (
        <div className="mt-3 border border-border/50 bg-card px-3 py-2.5">
          <p className="mb-1 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{t.perkEffect}</p>
          <p className={`text-sm font-semibold ${RARITY_TEXT[selected.rarity] ?? "text-muted-foreground"}`}>
            {selected.description}
          </p>
          {selectedGroup.tiers.length > 1 && (
            <>
              <PerkTierSlider
                key={`${selectedGroup.name}`}
                tiers={selectedGroup.tiers}
                selectedIndex={selectedIndex}
                onCommit={(idx) => {
                  const target = selectedGroup.tiers[idx]
                  if (target) onSelect(target)
                }}
              />
              <p className="mt-1 text-[11px] leading-snug text-muted-foreground">{t.perkTierHint}</p>
            </>
          )}
        </div>
      )}
    </div>
  )
}
