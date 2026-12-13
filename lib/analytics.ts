// Evenements personnalises envoyes a Rybbit (stats.lucasraffalli.com).
//
// Le script Rybbit (charge dans app/layout.tsx, en production seulement)
// expose `window.rybbit.event(nom, proprietes)`. Il est absent en dev et
// quand un bloqueur de pub l'arrete : dans ce cas on ne fait rien, sans bruit.
//
// Distinct de `lib/api/track.ts`, qui alimente le classement de popularite de
// l'API maison. Les deux ne se remplacent pas.

export type AnalyticsEventName =
  | "build_share" // lien de partage copie depuis une fiche
  | "build_qr_open" // dialogue QR ouvert
  | "screenshot_download" // capture telechargee
  | "compare_add" // fiche ajoutee au comparateur
  | "search_open" // recherche ouverte (clic ou Ctrl/Cmd+K)
  | "api_docs_click" // clic sur le lien API du menu
  | "feedback_prompt_click" // clic sur une invitation a donner son avis (source: nudge | inline)
  | "feedback_prompt_dismiss" // invitation fermee ("plus tard")

export type AnalyticsProps = Record<string, string | number | boolean>

declare global {
  interface Window {
    rybbit?: {
      event: (name: string, props?: AnalyticsProps) => void
    }
  }
}

// Fire-and-forget : un suivi rate ne doit jamais casser la page.
export function trackEvent(name: AnalyticsEventName, props?: AnalyticsProps): void {
  if (typeof window === "undefined") return

  try {
    window.rybbit?.event(name, props)
  } catch {
    // silencieux
  }
}
