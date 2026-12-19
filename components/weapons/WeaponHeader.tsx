"use client"

import { Ban, Camera, Check, GitCompareArrows, QrCode, Share2 } from "lucide-react"
import { useState } from "react"
import { QrShareDialog } from "@/components/share/QrShareDialog"
import { AssetImage } from "@/components/ui/asset-image"
import { Button } from "@/components/ui/button"
import { trackEvent } from "@/lib/analytics"
import { weaponIcon } from "@/lib/cdn"
import { RARITY_TEXT } from "@/lib/constants"
import { useCompareT } from "@/lib/compare/i18n"
import type { CompareMembership } from "@/lib/compare/store"
import type { RangedWeaponDetail, WeaponDetail } from "@/lib/types/weapon"

interface WeaponHeaderProps {
  weapon: WeaponDetail
  onShare: () => void
  copied: boolean
  onScreenshot: () => void
  // Path complet pour le QR (ex: "/fr/weapons/ranged/destroyer?t=2&l=30")
  sharePath: string
  // URL absolue pour affichage + copy (https://...)
  shareUrl: string
  onCompare: () => void
  // Etat du comparateur, pour basculer le libelle du bouton.
  compareState: CompareMembership
  // Non nul quand la fiche edite une colonne existante du comparateur.
  compareEditing: { dirty: boolean } | null
  compareFull: boolean
  compareCount: number
}

export function WeaponHeader({
  weapon,
  onShare,
  copied,
  onScreenshot,
  sharePath,
  shareUrl,
  onCompare,
  compareState,
  compareEditing,
  compareFull,
  compareCount,
}: WeaponHeaderProps) {
  const rarityColor = RARITY_TEXT[weapon.rarity] ?? "text-muted-foreground"
  const isRanged = weapon.type === "ranged"
  const t = useCompareT()
  const [qrOpen, setQrOpen] = useState(false)

  // En edition d'une colonne, le plafond de colonnes ne s'applique pas : on
  // remplace une entree, on n'en ajoute pas.
  const upToDate = compareEditing ? true : compareState === "exact"
  const blocked = !compareEditing && compareFull && compareState !== "exact"
  const compareLabel = compareEditing
    ? t.btnSynced
    : blocked
      ? t.btnFull
      : upToDate
        ? t.btnInCompare
        : compareState === "other-build"
          ? t.btnAddBuild
          : t.btnCompare
  const compareTitle = compareEditing
    ? t.titleSynced
    : upToDate
      ? t.titleExact
      : blocked
        ? t.titleFull
        : compareState === "other-build"
          ? t.titleOtherBuild
          : t.titleAdd

  return (
    <div className="border-b border-border/50 bg-background px-4 py-3 sm:px-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <AssetImage
            src={weaponIcon(weapon.icon, weapon.type === "ranged" ? "weapons-ranged" : "weapons-melee")}
            alt={weapon.name}
            className="size-10 shrink-0 object-contain sm:size-12"
          />
          <div>
            <h1 className="text-lg font-bold uppercase leading-tight text-foreground sm:text-xl">
              {weapon.name}
            </h1>
            <p className="text-xs text-muted-foreground sm:text-sm">
              <span className={`font-medium capitalize ${rarityColor}`}>{weapon.rarity}</span>
              {" / "}
              <span className="capitalize">{weapon.category}</span>
              {isRanged && (
                <>
                  {" / "}
                  <span className="capitalize">{(weapon as RangedWeaponDetail).ammoType}</span>
                </>
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {/* Quatre etats. La meme arme peut figurer plusieurs fois avec des
              builds differents, donc "deja dans le comparateur" ne suffit pas :
              tant que le build affiche differe de ceux deja compares, le bouton
              reste une action. Et un bouton desactive doit dire pourquoi sur le
              bouton lui-meme - un `title` ne s'affiche pas au toucher, ce qui
              rendait le plafond de colonnes totalement muet sur mobile. */}
          <Button
            size="xs"
            variant={upToDate ? "default" : "outline"}
            onClick={onCompare}
            // Le comparateur plein n'accepte plus d'ajout, mais mettre a jour
            // une colonne existante reste possible.
            disabled={upToDate || blocked}
            title={compareTitle}
          >
            {blocked ? (
              <Ban className="size-3" />
            ) : upToDate ? (
              <Check className="size-3" />
            ) : (
              <GitCompareArrows className="size-3" />
            )}
            {/* Ce bouton porte un etat, contrairement a ses voisins : son
                libelle reste visible a toutes les largeurs. */}
            <span>
              {compareLabel}
              {compareCount > 0 && ` (${compareCount})`}
            </span>
          </Button>
          <Button size="xs" variant="outline" onClick={onShare}>
            {copied ? <Check className="size-3" /> : <Share2 className="size-3" />}
            <span className="hidden sm:inline">{copied ? "Copied!" : "Share"}</span>
          </Button>
          <Button
            size="xs"
            variant="outline"
            onClick={() => {
              trackEvent("build_qr_open", { item_type: weapon.type, slug: weapon.slug })
              setQrOpen(true)
            }}
          >
            <QrCode className="size-3" />
            <span className="hidden sm:inline">QR</span>
          </Button>
          <Button size="xs" variant="outline" onClick={onScreenshot}>
            <Camera className="size-3" />
            <span className="hidden sm:inline">Screenshot</span>
          </Button>
        </div>
      </div>

      <QrShareDialog
        open={qrOpen}
        onOpenChange={setQrOpen}
        path={sharePath}
        fullUrl={shareUrl}
        title={weapon.name}
        description="Scan or download to share this build"
      />
    </div>
  )
}
