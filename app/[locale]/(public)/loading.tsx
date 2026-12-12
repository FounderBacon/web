export default function Loading() {
  return (
    // Une hauteur d'ecran complete garde le footer sous la ligne de flottaison
    // pendant le chargement : avec 60vh il etait visible puis repousse par la
    // page, ce qui comptait comme un gros saut de mise en page (CLS).
    <div className="flex min-h-screen items-center justify-center">
      <div className="size-10 animate-spin rounded-full border-2 border-muted border-t-king-500" />
    </div>
  )
}
