"use client"

import { Copy, MoreHorizontal, Plus, Trash2 } from "lucide-react"
import { AssetImage } from "@/components/ui/asset-image"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useMounted } from "@/hooks/use-mounted"
import { trackEvent } from "@/lib/analytics"
import { SERIES_COLORS, useCompare } from "@/lib/compare/store"
import { loadoutUsage, type NamedLoadout } from "@/lib/loadout/library"
import { useLoadout } from "@/lib/loadout/store"

/** Colonnes du comparateur par loadout (voir `loadoutUsage`). Vide avant l'hydratation. */
export function useLoadoutUsage(): Record<string, number[]> {
  const mounted = useMounted()
  const entries = useCompare((s) => s.entries)
  const loadouts = useLoadout((s) => s.loadouts)
  const activeId = useLoadout((s) => s.activeId)
  if (!mounted) return {}
  return loadoutUsage(
    entries.map((e) => e.init),
    loadouts.map((l) => l.id),
    activeId,
  )
}

/** Pastilles "Col 1", "Col 2"... dans la couleur de chaque colonne du comparateur. */
export function ColumnChips({ columns, prefix }: { columns: number[]; prefix?: string }) {
  if (columns.length === 0) return null
  return (
    <>
      {columns.map((i) => (
        <span
          key={i}
          className="inline-flex items-center px-1.5 py-0.5 text-[10px] font-bold leading-none text-background"
          style={{ backgroundColor: SERIES_COLORS[i] ?? SERIES_COLORS[0] }}
        >
          {prefix}Col {i + 1}
        </span>
      ))}
    </>
  )
}

/** Portraits d'un loadout : le commandant d'abord, un cran plus grand. */
export function HeroFaces({ loadout, size = "md" }: { loadout: NamedLoadout; size?: "sm" | "md" }) {
  const commander = loadout.commander
  const support = loadout.support.filter((s): s is NonNullable<typeof s> => s !== null)
  const small = size === "sm"
  if (!commander && support.length === 0) {
    return <span className="text-xs text-muted-foreground">No heroes</span>
  }
  return (
    <span className="flex items-center gap-0.5">
      {commander && (
        <span className={`relative shrink-0 overflow-hidden border border-border/60 ${small ? "size-6" : "size-8"}`}>
          <AssetImage src={commander.heroIconUrl} alt={commander.heroName} className="absolute inset-0 size-full object-cover" />
        </span>
      )}
      {support.map((slot, i) => (
        <span
          key={`${slot.heroSlug}-${i}`}
          className={`relative shrink-0 overflow-hidden border border-border/50 ${small ? "size-5" : "size-6"}`}
        >
          <AssetImage src={slot.heroIconUrl} alt={slot.heroName} className="absolute inset-0 size-full object-cover" />
        </span>
      ))}
    </span>
  )
}

interface LoadoutListProps {
  loadouts: NamedLoadout[]
  selectedId: string
  onSelect: (id: string) => void
  usage: Record<string, number[]>
  // "cards" : liste de la page, avec le perk d'equipe ; "rows" : lignes serrees du drawer.
  variant: "cards" | "rows"
  onCreate: () => void
  canCreate: boolean
  onDuplicate: (id: string) => void
  onDelete: (id: string) => void
  // D'ou viennent les actions, pour les statistiques.
  source: "page" | "drawer"
}

/**
 * Liste des loadouts de l'utilisateur, avec les colonnes du comparateur qui
 * utilisent chacun. Un clic en choisit un ; le menu "..." copie ou supprime.
 */
export function LoadoutList({
  loadouts,
  selectedId,
  onSelect,
  usage,
  variant,
  onCreate,
  canCreate,
  onDuplicate,
  onDelete,
  source,
}: LoadoutListProps) {
  const rows = variant === "rows"

  return (
    <div className="flex flex-col gap-2">
      <ul className="flex flex-col gap-2">
        {loadouts.map((loadout) => {
          const selected = loadout.id === selectedId
          const columns = usage[loadout.id] ?? []
          return (
            <li key={loadout.id} className="relative">
              <button
                type="button"
                onClick={() => {
                  trackEvent("loadout_select", { source })
                  onSelect(loadout.id)
                }}
                aria-pressed={selected}
                className={`flex w-full flex-col gap-2 border text-left transition-colors ${
                  rows ? "px-3 py-2.5 pr-9" : "p-3.5 pr-10"
                } ${
                  selected
                    ? "border-primary bg-primary/15 ring-1 ring-primary"
                    : "border-border/50 bg-card/40 hover:border-primary/50 hover:bg-card/60"
                }`}
              >
                <span className="flex items-center gap-2">
                  {rows && (
                    <span
                      aria-hidden
                      className={`flex size-4 shrink-0 items-center justify-center rounded-full border ${
                        selected ? "border-primary" : "border-muted-foreground"
                      }`}
                    >
                      {selected && <span className="size-2 rounded-full bg-primary" />}
                    </span>
                  )}
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold text-foreground">{loadout.name}</span>
                  {rows && <ColumnChips columns={columns} />}
                </span>
                <HeroFaces loadout={loadout} size={rows ? "sm" : "md"} />
                {!rows && (
                  <span className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                    <span className="truncate">
                      {loadout.teamPerks[0] ? `Team perk · ${loadout.teamPerks[0].name}` : "No team perk"}
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="text-[10px] uppercase tracking-wide">In compare</span>
                      {columns.length > 0 ? <ColumnChips columns={columns} /> : <span>not used</span>}
                    </span>
                  </span>
                )}
              </button>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    aria-label={`Actions for ${loadout.name}`}
                    className="absolute right-1.5 top-1.5 flex size-7 items-center justify-center text-muted-foreground transition-colors hover:text-foreground"
                  >
                    <MoreHorizontal className="size-4" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="min-w-40">
                  <DropdownMenuItem
                    disabled={!canCreate}
                    onSelect={() => {
                      trackEvent("loadout_duplicate", { source })
                      onDuplicate(loadout.id)
                    }}
                  >
                    <Copy className="size-3.5" />
                    Duplicate
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onSelect={() => {
                      // Un loadout rempli demande confirmation : il peut servir a des colonnes.
                      const filled = loadout.commander || loadout.support.some(Boolean) || loadout.teamPerks.length > 0
                      if (!filled || window.confirm(`Delete "${loadout.name}"?`)) {
                        trackEvent("loadout_delete", { source })
                        onDelete(loadout.id)
                      }
                    }}
                    className="text-destructive focus:text-destructive"
                  >
                    <Trash2 className="size-3.5" />
                    {loadouts.length <= 1 ? "Clear" : "Delete"}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </li>
          )
        })}
      </ul>

      <button
        type="button"
        onClick={() => {
          trackEvent("loadout_create", { source })
          onCreate()
        }}
        disabled={!canCreate}
        className="flex items-center justify-center gap-2 border border-dashed border-border px-3 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50"
      >
        <Plus className="size-4" />
        New loadout
      </button>
    </div>
  )
}
