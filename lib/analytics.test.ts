import { afterEach, describe, expect, it, vi } from "vitest"
import { trackEvent } from "./analytics"

afterEach(() => {
  vi.unstubAllGlobals()
})

describe("trackEvent", () => {
  it("ne fait rien cote serveur (pas de window)", () => {
    expect(() => trackEvent("search_open")).not.toThrow()
  })

  it("ne fait rien si le script Rybbit est absent (dev, bloqueur de pub)", () => {
    vi.stubGlobal("window", {})
    expect(() => trackEvent("build_share", { item_type: "ranged", slug: "boom-stick" })).not.toThrow()
  })

  it("transmet le nom et les proprietes a Rybbit", () => {
    const event = vi.fn()
    vi.stubGlobal("window", { rybbit: { event } })
    trackEvent("compare_add", { item_type: "melee", slug: "stormblade-legendary" })
    expect(event).toHaveBeenCalledWith("compare_add", { item_type: "melee", slug: "stormblade-legendary" })
  })

  it("accepte un evenement sans propriete", () => {
    const event = vi.fn()
    vi.stubGlobal("window", { rybbit: { event } })
    trackEvent("search_open")
    expect(event).toHaveBeenCalledWith("search_open", undefined)
  })

  it("n'interrompt jamais la page si Rybbit leve une erreur", () => {
    vi.stubGlobal("window", {
      rybbit: {
        event: () => {
          throw new Error("boom")
        },
      },
    })
    expect(() => trackEvent("api_docs_click")).not.toThrow()
  })
})
