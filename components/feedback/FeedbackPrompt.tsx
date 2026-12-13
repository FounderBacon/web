"use client"

import { MessageSquare, X } from "lucide-react"
import Link from "next/link"
import { useParams, usePathname } from "next/navigation"
import { useEffect, useState } from "react"
import { trackEvent } from "@/lib/analytics"

// Invitations a donner un avis. Le lien vers /feedback n'etait que dans le pied
// de page : presque personne ne le voyait. Deux formes :
//  - FeedbackPrompt : une ligne discrete en bas des fiches, avec la fiche en `scope` ;
//  - FeedbackNudge : une carte qui apparait apres quelques visites, et qui se
//    tait longtemps des qu'on l'a fermee ou utilisee.
// Les deux mesurent leurs clics (feedback_prompt_click) pour voir si ca marche.

type Lang = "en" | "fr"

const COPY: Record<Lang, { prompt: string; cta: string; title: string; body: string; later: string }> = {
  en: {
    prompt: "Something looks off, or missing?",
    cta: "Share your experience",
    title: "Enjoying FounderBacon?",
    body: "Tell us what works and what does not. It takes a minute and guides what we build next.",
    later: "Not now",
  },
  fr: {
    prompt: "Un chiffre bizarre, ou quelque chose manque ?",
    cta: "Partager ton expérience",
    title: "Tu aimes FounderBacon ?",
    body: "Dis-nous ce qui marche et ce qui manque. Ça prend une minute et ça guide ce qu'on construit ensuite.",
    later: "Plus tard",
  },
}

function useLang(): Lang {
  const { locale } = useParams<{ locale?: string }>()
  return locale === "fr" ? "fr" : "en"
}

// Ligne discrete, a poser en bas d'une fiche. `scope` suit la convention du
// formulaire : "type" ou "type/id" (ex. "weapon/chaos-exploder-legendary").
export function FeedbackPrompt({ scope }: { scope?: string }) {
  const lang = useLang()
  const { locale } = useParams<{ locale?: string }>()
  const t = COPY[lang]
  const href = `/${locale ?? "en"}/feedback${scope ? `?scope=${encodeURIComponent(scope)}` : ""}`

  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 px-4 pb-10 pt-2 text-xs text-muted-foreground lg:px-6">
      <MessageSquare className="size-3.5 shrink-0" aria-hidden="true" />
      <span>{t.prompt}</span>
      <Link
        href={href}
        onClick={() => trackEvent("feedback_prompt_click", { source: "inline", scope: scope ?? "" })}
        className="font-semibold text-primary underline underline-offset-4 hover:text-primary/80"
      >
        {t.cta}
      </Link>
    </p>
  )
}

const STORAGE_KEY = "fbcn-feedback-nudge"
const SESSION_KEY = "fbcn-feedback-nudge-session"
const MIN_VISITS = 3
const DELAY_MS = 20_000
const DAY_MS = 24 * 60 * 60 * 1000
const SNOOZE_DISMISS_MS = 14 * DAY_MS
const SNOOZE_CLICK_MS = 60 * DAY_MS

interface NudgeState {
  visits: number
  hiddenUntil: number
}

function readState(): NudgeState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<NudgeState>
      return { visits: Number(parsed.visits) || 0, hiddenUntil: Number(parsed.hiddenUntil) || 0 }
    }
  } catch {
    // stockage indisponible ou corrompu : on repart de zero
  }
  return { visits: 0, hiddenUntil: 0 }
}

function writeState(state: NudgeState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // mode prive strict : pas grave, l'invitation reviendra
  }
}

export function FeedbackNudge() {
  const lang = useLang()
  const { locale } = useParams<{ locale?: string }>()
  const pathname = usePathname()
  const [visible, setVisible] = useState(false)
  const t = COPY[lang]
  const onFeedbackPage = pathname.includes("/feedback")

  useEffect(() => {
    if (onFeedbackPage) return
    const state = readState()

    // Une visite = une session, pas un chargement de page.
    try {
      if (!window.sessionStorage.getItem(SESSION_KEY)) {
        window.sessionStorage.setItem(SESSION_KEY, "1")
        state.visits += 1
        writeState(state)
      }
    } catch {
      // sans sessionStorage on ne compte pas la visite : on ne sollicite pas
      return
    }

    if (state.visits < MIN_VISITS || Date.now() < state.hiddenUntil) return
    const timer = window.setTimeout(() => {
      if (document.visibilityState === "visible") setVisible(true)
    }, DELAY_MS)
    return () => window.clearTimeout(timer)
  }, [onFeedbackPage])

  if (!visible || onFeedbackPage) return null

  function snooze(ms: number) {
    const state = readState()
    writeState({ ...state, hiddenUntil: Date.now() + ms })
    setVisible(false)
  }

  return (
    <aside
      role="region"
      aria-label={t.title}
      className="fixed bottom-4 left-4 z-40 w-[calc(100vw-2rem)] max-w-xs border border-border bg-card p-4 shadow-lg"
    >
      <button
        type="button"
        onClick={() => {
          trackEvent("feedback_prompt_dismiss", { source: "nudge" })
          snooze(SNOOZE_DISMISS_MS)
        }}
        aria-label={t.later}
        className="absolute right-2 top-2 text-muted-foreground transition-colors hover:text-foreground"
      >
        <X className="size-4" />
      </button>
      <p className="flex items-center gap-2 pr-6 font-burbank text-lg uppercase leading-none text-foreground">
        <MessageSquare className="size-4 text-primary" aria-hidden="true" />
        {t.title}
      </p>
      <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{t.body}</p>
      <div className="mt-3 flex items-center gap-2">
        <Link
          href={`/${locale ?? "en"}/feedback`}
          onClick={() => {
            trackEvent("feedback_prompt_click", { source: "nudge" })
            snooze(SNOOZE_CLICK_MS)
          }}
          className="flex-1 bg-primary px-3 py-2 text-center text-xs font-bold uppercase tracking-wider text-primary-foreground transition-opacity hover:opacity-90"
        >
          {t.cta}
        </Link>
        <button
          type="button"
          onClick={() => {
            trackEvent("feedback_prompt_dismiss", { source: "nudge" })
            snooze(SNOOZE_DISMISS_MS)
          }}
          className="px-3 py-2 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          {t.later}
        </button>
      </div>
    </aside>
  )
}
