"use client"

import { Camera, Check, Copy, QrCode, Share2, Users } from "lucide-react"
import { usePathname, useSearchParams } from "next/navigation"
import { useEffect, useMemo, useRef, useState } from "react"
import { LoadoutEffect } from "@/components/loadout/LoadoutEffect"
import { LoadoutEditor } from "@/components/loadout/LoadoutEditor"
import { LoadoutList, useLoadoutUsage } from "@/components/loadout/LoadoutList"
import { LoadoutScreenshotDialog } from "@/components/loadout/LoadoutScreenshotDialog"
import { SectionContainer } from "@/components/public/SectionContainer"
import { QrShareDialog } from "@/components/share/QrShareDialog"
import { TooltipProvider } from "@/components/ui/tooltip"
import { useMounted } from "@/hooks/use-mounted"
import { trackEvent } from "@/lib/analytics"
import type { Locale } from "@/lib/i18n"
import { LOADOUTS_LIMIT, sameContent } from "@/lib/loadout/library"
import { hasAnyLoadout } from "@/lib/loadout/selectors"
import { useLoadout } from "@/lib/loadout/store"
import { decodeLoadoutFromParams, encodeLoadoutToParams, hasLoadoutParams } from "@/lib/loadout/url"

interface Props {
  locale: Locale
}

const actionClass =
  "flex items-center justify-center gap-2 border border-border/50 bg-card/40 px-3 py-2 text-sm font-semibold text-foreground transition-colors hover:bg-card disabled:cursor-not-allowed disabled:text-muted-foreground disabled:opacity-50"

export function HeroLoadoutBuilder({ locale: _locale }: Props) {
  const mounted = useMounted()
  const loadouts = useLoadout((s) => s.loadouts)
  const activeId = useLoadout((s) => s.activeId)
  const offensive = useLoadout((s) => s.offensive)
  const commander = useLoadout((s) => s.commander)
  const support = useLoadout((s) => s.support)
  const teamPerks = useLoadout((s) => s.teamPerks)
  const selectLoadout = useLoadout((s) => s.selectLoadout)
  const createLoadout = useLoadout((s) => s.createLoadout)
  const duplicateLoadout = useLoadout((s) => s.duplicateLoadout)
  const deleteLoadout = useLoadout((s) => s.deleteLoadout)
  const patchLoadout = useLoadout((s) => s.patchLoadout)

  const usage = useLoadoutUsage()
  const searchParams = useSearchParams()
  const pathname = usePathname()

  // Le loadout choisi dans la liste est le loadout actif : c'est celui que les
  // fiches d'arme et de piege appliquent, et celui que l'URL et les exports decrivent.
  const active = loadouts.find((l) => l.id === activeId) ?? loadouts[0]
  const filled = hasAnyLoadout({ commander, support, teamPerks })

  // ── Auto-load depuis URL au mount (lien partage) ──────────────
  // Une equipe recue par lien est ajoutee a la liste plutot que d'ecraser le
  // loadout en cours ; si la liste la contient deja (l'URL reflete en continu
  // le loadout actif, donc un rechargement la retrouve), on la selectionne.
  // Le sync URL <-> store reste actif apres.
  const loadedFromUrlRef = useRef(false)
  const [loadingShared, setLoadingShared] = useState(false)
  const [syncEnabled, setSyncEnabled] = useState(false)
  useEffect(() => {
    if (loadedFromUrlRef.current) return
    loadedFromUrlRef.current = true
    const params = new URLSearchParams(searchParams.toString())
    if (!hasLoadoutParams(params)) {
      setSyncEnabled(true)
      return
    }
    setLoadingShared(true)
    decodeLoadoutFromParams(params)
      .then((snapshot) => {
        const state = useLoadout.getState()
        const existing = state.loadouts.find((l) => sameContent(l, snapshot))
        if (existing) state.selectLoadout(existing.id)
        else state.createLoadout({ name: "Shared loadout", content: snapshot })
        if (snapshot.offensive > 0) state.setOffensive(snapshot.offensive)
      })
      .finally(() => {
        setLoadingShared(false)
        setSyncEnabled(true)
      })
  }, [searchParams])

  // ── Share path/url (calcule a chaque changement du loadout) ───
  const { sharePath, shareUrl } = useMemo(() => {
    const params = encodeLoadoutToParams({ commander, support, teamPerks, offensive })
    const query = params.toString()
    const path = query ? `${pathname}?${query}` : pathname
    const origin = typeof window !== "undefined" ? window.location.origin : ""
    return { sharePath: path, shareUrl: `${origin}${path}` }
  }, [commander, support, teamPerks, offensive, pathname])

  // ── Sync URL barre <-> store ──────────────────────────────────
  // L'URL reflete toujours le loadout actif : copier depuis la barre = partage direct.
  useEffect(() => {
    if (!syncEnabled) return
    if (typeof window === "undefined") return
    const current = window.location.pathname + window.location.search
    if (current === sharePath) return
    window.history.replaceState(null, "", sharePath)
  }, [syncEnabled, sharePath])

  const [copied, setCopied] = useState(false)
  const copiedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  function handleShare() {
    if (!filled) return
    navigator.clipboard
      .writeText(shareUrl)
      .then(() => {
        setCopied(true)
        if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current)
        copiedTimerRef.current = setTimeout(() => setCopied(false), 2000)
      })
      .catch(() => {
        // Copie refusee : l'URL de la barre d'adresse fait le travail.
      })
  }
  useEffect(() => () => {
    if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current)
  }, [])

  const [qrOpen, setQrOpen] = useState(false)
  const [screenshotOpen, setScreenshotOpen] = useState(false)

  const canCreate = loadouts.length < LOADOUTS_LIMIT

  return (
    <TooltipProvider delayDuration={200}>
      <SectionContainer className="mx-auto max-w-7xl px-4 py-8 md:px-10 md:py-12">
        <header className="mb-8 flex flex-col gap-3 border-b border-border/50 pb-6 md:flex-row md:items-end md:justify-between">
          <div className="flex flex-col gap-3">
            <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.3em] text-muted-foreground">
              <Users className="size-3" />
              Loadout builder
            </p>
            <h1 className="font-burbank text-4xl uppercase leading-none text-foreground md:text-6xl">Hero loadouts</h1>
            <p className="max-w-2xl text-sm text-muted-foreground md:text-base">
              Keep several hero teams, edit one at a time, and use any of them in the weapon compare. Changing a loadout
              updates every compare column that uses it.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              trackEvent("loadout_create", { source: "page" })
              createLoadout()
            }}
            disabled={!canCreate}
            className="flex items-center justify-center gap-2 bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            New loadout
          </button>
        </header>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)]">
          <aside className="flex flex-col gap-3">
            <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              My loadouts · {mounted ? loadouts.length : 1}
            </p>
            <LoadoutList
              loadouts={loadouts}
              selectedId={active.id}
              onSelect={selectLoadout}
              usage={usage}
              variant="cards"
              source="page"
              onCreate={() => createLoadout()}
              canCreate={canCreate}
              onDuplicate={duplicateLoadout}
              onDelete={deleteLoadout}
            />
            <p className="text-[11px] text-muted-foreground">
              Loadouts are saved in this browser. The selected one is also the one weapon and trap pages use.
            </p>
          </aside>

          <section className="border border-border/50 bg-card/30 p-4 md:p-6">
            <LoadoutEditor
              loadout={active}
              columns={usage[active.id] ?? []}
              onPatch={(patch) => patchLoadout(active.id, patch)}
              actions={
                <>
                  <button type="button" onClick={() => duplicateLoadout(active.id)} disabled={!canCreate} className={actionClass}>
                    <Copy className="size-4" />
                    Duplicate
                  </button>
                  <button type="button" onClick={handleShare} disabled={!filled || loadingShared} className={actionClass}>
                    {copied ? <Check className="size-4 text-uncommon" /> : <Share2 className="size-4" />}
                    {copied ? "Copied" : "Share"}
                  </button>
                  <button type="button" onClick={() => setQrOpen(true)} disabled={!filled || loadingShared} className={actionClass}>
                    <QrCode className="size-4" />
                    QR
                  </button>
                  <button type="button" onClick={() => setScreenshotOpen(true)} disabled={!filled || loadingShared} className={actionClass}>
                    <Camera className="size-4" />
                    Screenshot
                  </button>
                </>
              }
            />
          </section>
        </div>

        <div className="mt-6">
          <LoadoutEffect />
        </div>
      </SectionContainer>

      <QrShareDialog
        open={qrOpen}
        onOpenChange={setQrOpen}
        path={sharePath}
        fullUrl={shareUrl}
        title="Hero loadout"
        description="Scan or download to share this loadout"
      />

      <LoadoutScreenshotDialog
        open={screenshotOpen}
        onOpenChange={setScreenshotOpen}
        commander={commander}
        support={support}
        teamPerks={teamPerks}
        offensive={offensive}
        sharePath={sharePath}
      />
    </TooltipProvider>
  )
}
