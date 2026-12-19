import { Crosshair, Flame, Gauge, Layers, RotateCcw, Shield, Skull, Sparkles, Target, Zap } from "lucide-react"
import type { Perk } from "@/lib/types/weapon"

// Le site n'a pas d'icones de perk d'arme : un glyphe par famille d'effet tient
// lieu de repere visuel. Reconnaissable d'un coup d'oeil, il ne dit pas lequel
// des perks de la famille c'est — le nom reste dans l'infobulle.
const GLYPHS: [RegExp, (className?: string) => React.ReactElement][] = [
  [/crit[-_ ]?(chance|rating)/, (c) => <Crosshair className={c} aria-hidden />],
  [/crit[-_ ]?(damage|multi)/, (c) => <Zap className={c} aria-hidden />],
  [/fire[-_ ]?rate|firing/, (c) => <Gauge className={c} aria-hidden />],
  [/reload/, (c) => <RotateCcw className={c} aria-hidden />],
  [/magazine|clip|ammo/, (c) => <Layers className={c} aria-hidden />],
  [/accuracy|spread|stability|recoil/, (c) => <Target className={c} aria-hidden />],
  [/durab/, (c) => <Shield className={c} aria-hidden />],
  [/impact|stun|knock/, (c) => <Skull className={c} aria-hidden />],
  [/damage/, (c) => <Flame className={c} aria-hidden />],
]

export function PerkGlyph({ perk, className }: { perk: Perk; className?: string }) {
  const haystack = `${perk.category} ${perk.perkId}`.toLowerCase()
  const render = GLYPHS.find(([pattern]) => pattern.test(haystack))?.[1]
  return render ? render(className) : <Sparkles className={className} aria-hidden />
}
