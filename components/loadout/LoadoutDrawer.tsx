"use client"

import { ExternalLink, Users } from "lucide-react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect } from "react"
import { trackEvent } from "@/lib/analytics"
import { LoadoutEditor } from "@/components/loadout/LoadoutEditor"
import { LoadoutList, useLoadoutUsage } from "@/components/loadout/LoadoutList"
import { Button } from "@/components/ui/button"
import { Sheet, SheetBody, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { TooltipProvider } from "@/components/ui/tooltip"
import { defaultLocale, isValidLocale, type Locale } from "@/lib/i18n"
import { LOADOUTS_LIMIT } from "@/lib/loadout/library"
import { useLoadout } from "@/lib/loadout/store"

/** Colonne du comparateur pour laquelle le drawer choisit un loadout. */
export interface LoadoutDrawerColumn {
  // Libelle de la colonne ("Col 1 · Typewriter T5") et sa couleur de serie.
  label: string
  color: string
  // Loadout actuellement applique a la colonne.
  selectedId: string
  onSelect: (id: string) => void
}

interface LoadoutDrawerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  // Sans colonne, choisir un loadout change le loadout actif (navbar, fiches).
  column?: LoadoutDrawerColumn
}

// Extrait la locale du pathname Next ("/fr/heroes/..." -> "fr"). Fallback default.
function localeFromPath(pathname: string): Locale {
  const seg = pathname.split("/")[1] ?? ""
  return isValidLocale(seg) ? seg : defaultLocale
}

/**
 * Version rapide de la page Loadout : la meme liste et le meme editeur, dans un
 * tiroir. Ouvert depuis une colonne du comparateur, il choisit le loadout de
 * cette colonne ; ouvert depuis la navbar, il change le loadout actif.
 */
export function LoadoutDrawer({ open, onOpenChange, column }: LoadoutDrawerProps) {
  const pathname = usePathname()
  const locale = localeFromPath(pathname)
  const onBuilderPage = pathname.startsWith(`/${locale}/hero-loadout`)

  const loadouts = useLoadout((s) => s.loadouts)
  const activeId = useLoadout((s) => s.activeId)
  const selectLoadout = useLoadout((s) => s.selectLoadout)
  const createLoadout = useLoadout((s) => s.createLoadout)
  const duplicateLoadout = useLoadout((s) => s.duplicateLoadout)
  const deleteLoadout = useLoadout((s) => s.deleteLoadout)
  const patchLoadout = useLoadout((s) => s.patchLoadout)
  const usage = useLoadoutUsage()

  const selectedId = column?.selectedId ?? activeId
  const selected = loadouts.find((l) => l.id === selectedId) ?? loadouts.find((l) => l.id === activeId) ?? loadouts[0]
  const canCreate = loadouts.length < LOADOUTS_LIMIT
  const fromCompare = column !== undefined

  useEffect(() => {
    if (open) trackEvent("loadout_drawer_open", { source: fromCompare ? "compare" : "navbar" })
  }, [open, fromCompare])

  function choose(id: string) {
    if (column) column.onSelect(id)
    else selectLoadout(id)
  }

  function create() {
    // Depuis une colonne, la nouvelle equipe est pour elle : le loadout actif
    // (celui des fiches d'arme) ne bouge pas.
    const id = createLoadout({ activate: !column })
    if (id && column) column.onSelect(id)
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="bg-king-900 sm:max-w-[480px]">
        <TooltipProvider delayDuration={200}>
          <SheetHeader>
            <SheetTitle className="flex items-center gap-2">
              <Users className="size-4" />
              Hero loadouts
            </SheetTitle>
            <SheetDescription asChild>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                {column ? (
                  <>
                    Applies to
                    <span
                      className="px-1.5 py-0.5 text-[10px] font-bold leading-none text-background"
                      style={{ backgroundColor: column.color }}
                    >
                      {column.label}
                    </span>
                  </>
                ) : (
                  "Saved across pages and sessions."
                )}
              </div>
            </SheetDescription>
          </SheetHeader>

          <SheetBody className="flex flex-col gap-6">
            <section className="flex flex-col gap-2">
              <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">My loadouts</p>
              <LoadoutList
                loadouts={loadouts}
                selectedId={selected.id}
                onSelect={choose}
                usage={usage}
                variant="rows"
                source="drawer"
                onCreate={create}
                canCreate={canCreate}
                onDuplicate={duplicateLoadout}
                onDelete={deleteLoadout}
              />
            </section>

            <section className="border border-border/50 bg-background/40 p-3">
              <LoadoutEditor
                loadout={selected}
                columns={usage[selected.id] ?? []}
                compact
                onPatch={(patch) => patchLoadout(selected.id, patch)}
              />
            </section>
          </SheetBody>

          <SheetFooter className="flex-row items-center justify-between gap-3">
            {onBuilderPage ? (
              <span />
            ) : (
              <Link
                href={`/${locale}/hero-loadout`}
                onClick={() => {
                  // La page complete ouvre le loadout actif : celui qu'on regardait.
                  selectLoadout(selected.id)
                  onOpenChange(false)
                }}
                className="flex items-center gap-1.5 text-xs font-medium text-primary transition-colors hover:text-primary/80"
              >
                Open full builder
                <ExternalLink className="size-3.5" />
              </Link>
            )}
            <Button size="sm" onClick={() => onOpenChange(false)}>
              Done
            </Button>
          </SheetFooter>
        </TooltipProvider>
      </SheetContent>
    </Sheet>
  )
}
