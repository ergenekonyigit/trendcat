import "./styles/tokens.css"
import "./styles/app.css"

import * as Effect from "effect/Effect"
import { pipe } from "effect/Function"
import * as Layer from "effect/Layer"
import * as FetchHttpClient from "effect/http/FetchHttpClient"
import * as HttpClient from "effect/http/HttpClient"
import { BrowserHost } from "effect/ui/html"
import { GitHubClient, HackerNewsClient, PreferencesStorage, ThemeSync } from "#services"
import { App, Commands } from "#ui"

const container = globalThis.document.getElementById("app")

if (container !== null) {
  const noTracerPropagation = Layer.succeed(HttpClient.TracerPropagationEnabled, false)
  const httpLayer = Layer.provide(FetchHttpClient.layer, noTracerPropagation)
  const githubLayer = GitHubClient.makeLayer({
    trendingBaseUrl: import.meta.env.DEV
      ? `${globalThis.location.origin}/api/github-trending`
      : undefined
  })

  const servicesLayer = pipe(
    Layer.mergeAll(
      PreferencesStorage.layerBrowser,
      ThemeSync.layerBrowser,
      githubLayer,
      HackerNewsClient.layer
    ),
    Layer.provide(httpLayer)
  )

  const commandsLayer = Layer.provide(Commands.layerLive, servicesLayer)
  const appLayer = Layer.provide(BrowserHost.mount(App, {}, container), commandsLayer)

  Effect.runFork(
    Effect.provideService(
      Layer.launch(appLayer),
      HttpClient.TracerPropagationEnabled,
      false
    )
  )
}
