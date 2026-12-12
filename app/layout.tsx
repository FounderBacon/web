import "./globals.css"
import { Poppins } from "next/font/google"
import localFont from "next/font/local"
import Script from "next/script"
import { ThemeProvider, FeatureProvider, RouteGuard } from "@/components/providers"
import { isProduction } from "@/lib/env"
import { fetchFeatures } from "@/lib/features"

const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
})

const headingNow = localFont({
  src: "./fonts/Heading_Now.ttf",
  variable: "--font-heading",
})

const burbank = localFont({
  src: "./fonts/burbankbigcondensed_black.otf",
  variable: "--font-burbank",
})

const akkordeonEight = localFont({
  src: "./fonts/akkordeon/Akkordeon Eight.otf",
  variable: "--font-akkordeon-8",
})

const akkordeonNine = localFont({
  src: "./fonts/akkordeon/Akkordeon Nine.otf",
  variable: "--font-akkordeon-9",
})

const akkordeonTen = localFont({
  src: "./fonts/akkordeon/Akkordeon Ten.otf",
  variable: "--font-akkordeon-10",
})

const akkordeonEleven = localFont({
  src: "./fonts/akkordeon/Akkordeon Eleven.otf",
  variable: "--font-akkordeon-11",
})

const akkordeonTwelve = localFont({
  src: "./fonts/akkordeon/Akkordeon Twelve.otf",
  variable: "--font-akkordeon-12",
})

const akkordeonThirteen = localFont({
  src: "./fonts/akkordeon/Akkordeon Thirteen.otf",
  variable: "--font-akkordeon-13",
})

const API_ORIGIN = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "")

// Analytics auto-hebergees (stats.lucasraffalli.com). Le siteId est un
// identifiant public, pas un secret.
// Charge uniquement en production pour ne pas polluer les stats avec
// le trafic local et les previews.
const ANALYTICS_SRC = "https://stats.lucasraffalli.com/api/script.js?siteId=2710a03e89e5"

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const features = await fetchFeatures()

  return (
    <html
      lang="en"
      className={`${poppins.variable} ${headingNow.variable} ${burbank.variable} ${akkordeonEight.variable} ${akkordeonNine.variable} ${akkordeonTen.variable} ${akkordeonEleven.variable} ${akkordeonTwelve.variable} ${akkordeonThirteen.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        {API_ORIGIN && <link rel="preconnect" href={API_ORIGIN} crossOrigin="anonymous" />}
        <link rel="preconnect" href="https://cdn.founderbacon.com" crossOrigin="anonymous" />
        <link rel="dns-prefetch" href="https://cdn.founderbacon.com" />
      </head>
      <body className="container m-0 overflow-x-clip bg-background p-0 text-foreground">
        {isProduction() && <Script defer src={ANALYTICS_SRC} strategy="afterInteractive" />}
        <FeatureProvider initial={features}>
          <ThemeProvider attribute="class" defaultTheme="dark" enableSystem disableTransitionOnChange>
            <RouteGuard>
              {children}
            </RouteGuard>
          </ThemeProvider>
        </FeatureProvider>
      </body>
    </html>
  )
}
