// Decouvre les routes publiques depuis le systeme de fichiers de app/[locale]
// et ecrit lib/sitemap-routes.generated.json, lu par app/sitemap.ts.
//
// Execute automatiquement avant `dev` et `build` (voir package.json) : ajouter
// une page ne demande plus de toucher au sitemap.
//
// Regles :
//   - une page statique (sans segment dynamique) est incluse ;
//   - une page dynamique ([slug], [type]...) est listee a part, le sitemap
//     sait lui associer une liste d'elements via l'API ;
//   - sont exclues : le groupe (auth), les segments login/auth/dev, et toute
//     page dont le fichier (ou un layout parent) declare `index: false`.
import { readdirSync, readFileSync, statSync, writeFileSync, existsSync } from "node:fs"
import { join, relative, sep, dirname } from "node:path"
import { fileURLToPath } from "node:url"

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..")
const LOCALE_DIR = join(ROOT, "app", "[locale]")
const OUT = join(ROOT, "lib", "sitemap-routes.generated.json")

const EXCLUDED_GROUPS = new Set(["(auth)"])
const EXCLUDED_SEGMENTS = new Set(["login", "auth", "dev"])

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name)
    if (statSync(full).isDirectory()) yield* walk(full)
    else yield full
  }
}

// Vrai si la page ou un layout situe entre app/[locale] (exclu) et la page
// declare `index: false`.
function isNoIndex(pageFile) {
  let dir = dirname(pageFile)
  while (dir.startsWith(LOCALE_DIR) && dir !== LOCALE_DIR) {
    for (const f of ["page.tsx", "layout.tsx"]) {
      const p = join(dir, f)
      if (existsSync(p) && /index:\s*false/.test(readFileSync(p, "utf8"))) return true
    }
    dir = dirname(dir)
  }
  return false
}

const staticPaths = []
const dynamicPaths = []

for (const file of walk(LOCALE_DIR)) {
  if (!file.endsWith(`${sep}page.tsx`)) continue
  const segments = relative(LOCALE_DIR, dirname(file)).split(sep).filter(Boolean)
  if (segments.some((s) => EXCLUDED_GROUPS.has(s))) continue
  const url = segments.filter((s) => !/^\(.*\)$/.test(s))
  if (url.some((s) => EXCLUDED_SEGMENTS.has(s))) continue
  if (isNoIndex(file)) continue
  const path = url.length ? `/${url.join("/")}` : ""
  ;(url.some((s) => s.startsWith("[")) ? dynamicPaths : staticPaths).push(path)
}

staticPaths.sort()
dynamicPaths.sort()
writeFileSync(OUT, `${JSON.stringify({ static: staticPaths, dynamic: dynamicPaths }, null, 2)}\n`)
console.log(`sitemap routes: ${staticPaths.length} statiques, ${dynamicPaths.length} dynamiques`)
