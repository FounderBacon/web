import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

// L'URL et la cle sont lues au chargement du module : on les pose avant chaque import.
const KEY = "k".repeat(24)

async function load() {
  return import("./feedback")
}

function mockFetch(status = 201) {
  const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ ok: true, id: "x" }), { status }))
  vi.stubGlobal("fetch", fetchMock)
  return fetchMock
}

function sentBody(fetchMock: ReturnType<typeof vi.fn>) {
  const [, init] = fetchMock.mock.calls[0] as [string, RequestInit]
  return JSON.parse(init.body as string)
}

beforeEach(() => {
  vi.resetModules()
  vi.stubEnv("NEXT_PUBLIC_CLARITY_KEY", KEY)
  vi.stubEnv("NEXT_PUBLIC_CLARITY_URL", "https://clarity.test/")
  vi.stubEnv("NEXT_PUBLIC_APP_VERSION", "0.3.6")
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe("submitFeedback : requete envoyee a Clarity", () => {
  it("poste sur /v1/issues avec la cle de projet", async () => {
    const fetchMock = mockFetch()
    const { submitFeedback } = await load()
    await submitFeedback({ type: "bug", subject: "Stat fausse", message: "Le DPS ne bouge pas" })

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe("https://clarity.test/v1/issues")
    expect(init.method).toBe("POST")
    expect((init.headers as Record<string, string>)["X-Project-Key"]).toBe(KEY)
    expect(sentBody(fetchMock)).toMatchObject({
      type: "bug",
      title: "Stat fausse",
      description: "Le DPS ne bouge pas",
      version: "0.3.6",
      zone: "Site",
    })
  })

  it.each([
    ["bug", "bug"],
    ["feature", "idea"],
    ["data-correction", "bug"],
    ["general", "question"],
    ["praise", "question"],
  ] as const)("le type %s part comme %s, et reste dans context.type", async (type, expected) => {
    const fetchMock = mockFetch()
    const { submitFeedback } = await load()
    await submitFeedback({ type, subject: "Sujet", message: "Message" })
    const body = sentBody(fetchMock)
    expect(body.type).toBe(expected)
    expect(body.context.type).toBe(type)
  })

  it("range les corrections de donnees dans la zone Donnees", async () => {
    const fetchMock = mockFetch()
    const { submitFeedback } = await load()
    await submitFeedback({ type: "data-correction", subject: "Sujet", message: "Message", resourceType: "weapon" })
    expect(sentBody(fetchMock).zone).toBe("Données")
  })

  it("deduit la zone de la fiche d'origine", async () => {
    const fetchMock = mockFetch()
    const { submitFeedback } = await load()
    await submitFeedback({ type: "bug", subject: "Sujet", message: "Message", resourceType: "trap", resourceId: "anti-air-trap-rare" })
    const body = sentBody(fetchMock)
    expect(body.zone).toBe("Pièges")
    expect(body.context.scope).toBe("trap/anti-air-trap-rare")
  })

  it("joint la page, la langue, la note et le pseudo au contexte", async () => {
    const fetchMock = mockFetch()
    const { submitFeedback } = await load()
    await submitFeedback({ type: "general", subject: "Sujet", message: "Message", pageUrl: "/fr/feedback", rating: 4, pseudo: "Lucas" })
    expect(sentBody(fetchMock).context).toMatchObject({ page: "/fr/feedback", locale: "fr", rating: 4, pseudo: "Lucas" })
  })

  it("n'envoie l'email que s'il est rempli", async () => {
    const fetchMock = mockFetch()
    const { submitFeedback } = await load()
    await submitFeedback({ type: "bug", subject: "Sujet", message: "Message" })
    expect(sentBody(fetchMock)).not.toHaveProperty("email")

    const second = mockFetch()
    await submitFeedback({ type: "bug", subject: "Sujet", message: "Message", contactEmail: "a@b.co" })
    expect(sentBody(second).email).toBe("a@b.co")
  })
})

describe("submitFeedback : erreurs", () => {
  it.each([
    [400, "validation"],
    [429, "rateLimited"],
    [502, "server"],
    [401, "unknown"],
  ] as const)("HTTP %s devient %s", async (status, kind) => {
    mockFetch(status)
    const { submitFeedback, FeedbackError } = await load()
    const error = await submitFeedback({ type: "bug", subject: "Sujet", message: "Message" }).catch((e) => e)
    expect(error).toBeInstanceOf(FeedbackError)
    expect(error.kind).toBe(kind)
  })

  it("un echec reseau (hors ligne, CORS) devient unknown", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")))
    const { submitFeedback } = await load()
    const error = await submitFeedback({ type: "bug", subject: "Sujet", message: "Message" }).catch((e) => e)
    expect(error.kind).toBe("unknown")
  })

  it("sans cle, n'appelle pas Clarity", async () => {
    vi.stubEnv("NEXT_PUBLIC_CLARITY_KEY", "")
    const fetchMock = mockFetch()
    const { submitFeedback } = await load()
    const error = await submitFeedback({ type: "bug", subject: "Sujet", message: "Message" }).catch((e) => e)
    expect(error.kind).toBe("unknown")
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
