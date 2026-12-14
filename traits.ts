import { OpenAiClient, OpenAiLanguageModel } from "@effect/ai-openai-compat"
import * as Config from "effect/Config"
import * as Layer from "effect/Layer"
import type { TraitsConfig } from "traits"
import { GoogleDecisionModel } from "#traits"

const layerGoogleLanguageClient = OpenAiClient.layerConfig({
  apiKey: Config.Redacted("GEMINI_API_KEY"),
  apiUrl: Config.succeed("https://generativelanguage.googleapis.com/v1beta/openai")
})

export default {
  layerDecisionModel: GoogleDecisionModel.layerConfig({
    apiKey: Config.Redacted("GEMINI_API_KEY"),
    model: "gemini-decision-1",
    concurrency: 6,
    cacheDir: ".agents/traits/decision-cache"
  }),
  layerLanguageModel: OpenAiLanguageModel.layer({
    model: "gemini-4-hydrogen",
    config: { strictJsonSchema: true }
  }).pipe(Layer.provide(layerGoogleLanguageClient)),
  excludes: ["**/dist/**", "**/node_modules/**", "**/oxlint/**"]
} satisfies TraitsConfig
