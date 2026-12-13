import { ENVIRONMENT } from "@/lib/env"
import type { CreateFeedbackPayload, FeedbackType } from "@/lib/types/feedback"

// Les retours partent vers Clarity (clarity-api, l'API commune des projets) :
// chaque envoi est range dans Notion (AEGIS > Issues) et previent par mail.
//
// L'appel part du navigateur. La cle de projet identifie FounderBacon, elle ne
// protege rien (elle est lisible dans le bundle) : si quelqu'un en abuse, on la
// change cote Clarity. Le serveur n'accepte que les origines de CORS_ORIGINS, et
// limite les envois par IP, d'ou l'appel direct plutot qu'un relais par Next
// (toutes les IP seraient celles de Vercel).
const CLARITY_URL = (process.env.NEXT_PUBLIC_CLARITY_URL ?? "https://clarity.lucasraffalli.com").replace(/\/$/, "")
const CLARITY_KEY = process.env.NEXT_PUBLIC_CLARITY_KEY
const APP_VERSION = process.env.NEXT_PUBLIC_APP_VERSION
const TIMEOUT_MS = 15_000

export type FeedbackErrorKind =
  | "validation" // 400 : corps refuse par Clarity
  | "rateLimited" // 429 : 5 envois par 10 minutes et par IP
  | "server" // 5xx : Notion ou Clarity indisponible
  | "unknown" // cle absente ou refusee (401), reseau, CORS

export class FeedbackError extends Error {
  constructor(
    public kind: FeedbackErrorKind,
    message: string,
  ) {
    super(message)
    this.name = "FeedbackError"
  }
}

function classify(status: number): FeedbackErrorKind {
  if (status === 400) return "validation"
  if (status === 429) return "rateLimited"
  if (status >= 500) return "server"
  return "unknown"
}

type ClarityType = "bug" | "idea" | "question"

// Clarity ne connait que trois types. Une correction de donnees est un bug, un
// compliment ou un message general est une question ; le type d'origine part
// dans `context.type` pour ne rien perdre.
const CLARITY_TYPE: Record<FeedbackType, ClarityType> = {
  bug: "bug",
  feature: "idea",
  "data-correction": "bug",
  general: "question",
  praise: "question",
}

// Zones telles que Clarity les range dans Notion : en francais quelle que soit
// la langue du site, ce sont des categories de la base et non du texte affiche.
const ZONES: Record<string, string> = {
  weapon: "Armes",
  weapons: "Armes",
  trap: "Pièges",
  traps: "Pièges",
  hero: "Héros",
  heroes: "Héros",
  survivor: "Survivants",
  survivors: "Survivants",
  compare: "Comparateur",
}

function zoneFor(payload: CreateFeedbackPayload): string {
  if (payload.type === "data-correction") return "Données"
  return ZONES[(payload.resourceType ?? "").toLowerCase()] ?? "Site"
}

// "macOS · Chrome" : assez pour reproduire un bug, rien de personnel.
function describeClient(): string | undefined {
  if (typeof navigator === "undefined") return undefined
  const ua = navigator.userAgent
  const os = /iPhone|iPad|iPod/.test(ua)
    ? "iOS"
    : /Android/.test(ua)
      ? "Android"
      : /Windows/.test(ua)
        ? "Windows"
        : /Mac OS X|Macintosh/.test(ua)
          ? "macOS"
          : /CrOS/.test(ua)
            ? "ChromeOS"
            : /Linux/.test(ua)
              ? "Linux"
              : undefined
  const browser = /Edg\//.test(ua)
    ? "Edge"
    : /OPR\//.test(ua)
      ? "Opera"
      : /Firefox\//.test(ua)
        ? "Firefox"
        : /Chrome\//.test(ua)
          ? "Chrome"
          : /Safari\//.test(ua)
            ? "Safari"
            : undefined
  const label = [os, browser].filter(Boolean).join(" · ")
  return label ? label.slice(0, 80) : undefined
}

// Champs propres a FounderBacon (20 au maximum cote Clarity).
function buildContext(payload: CreateFeedbackPayload): Record<string, string | number> {
  const context: Record<string, string | number> = { type: payload.type, env: ENVIRONMENT }
  if (payload.pageUrl) {
    context.page = payload.pageUrl.slice(0, 300)
    const locale = payload.pageUrl.split("/")[1]
    if (locale === "en" || locale === "fr") context.locale = locale
  }
  if (payload.resourceType) {
    context.scope = [payload.resourceType, payload.resourceId].filter(Boolean).join("/").slice(0, 300)
  }
  if (payload.rating) context.rating = payload.rating
  if (payload.pseudo) context.pseudo = payload.pseudo.slice(0, 300)
  return context
}

// POST {Clarity}/v1/issues. Les champs facultatifs vides ne partent pas :
// Clarity refuse un email vide.
export async function submitFeedback(payload: CreateFeedbackPayload): Promise<void> {
  if (!CLARITY_KEY) throw new FeedbackError("unknown", "NEXT_PUBLIC_CLARITY_KEY is not set")

  const os = describeClient()
  const body = {
    type: CLARITY_TYPE[payload.type],
    title: payload.subject,
    description: payload.message,
    zone: zoneFor(payload),
    ...(APP_VERSION && { version: APP_VERSION }),
    ...(os && { os }),
    context: buildContext(payload),
    ...(payload.contactEmail && { email: payload.contactEmail }),
  }

  let res: Response
  try {
    res = await fetch(`${CLARITY_URL}/v1/issues`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Project-Key": CLARITY_KEY },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
  } catch (err) {
    // Hors ligne, delai depasse ou origine refusee par le CORS de Clarity.
    throw new FeedbackError("unknown", err instanceof Error ? err.message : "Network error")
  }

  if (!res.ok) throw new FeedbackError(classify(res.status), `Clarity answered ${res.status}`)
}
