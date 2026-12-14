import { assert, it } from "@effect/vitest"
import * as Effect from "effect/Effect"
import * as Fiber from "effect/Fiber"
import * as Layer from "effect/Layer"
import * as Option from "effect/Option"
import * as Schema from "effect/Schema"
import * as FetchHttpClient from "effect/http/FetchHttpClient"
import * as HttpClient from "effect/http/HttpClient"
import * as HttpClientError from "effect/http/HttpClientError"
import * as HttpClientResponse from "effect/http/HttpClientResponse"
import * as TestClock from "effect/testing/TestClock"
import { GitHub, Preferences } from "#domain"
import { GitHubClient, GitHubRequestTimeout } from "#services"

const sampleTrendingHtml = `
<div class="Box">
  <div>
    <article class="Box-row">
      <h2 class="h3 lh-condensed">
        <a href="/Effect-TS/effect" class="Link">
          <span class="text-normal">Effect-TS /</span>
          effect
        </a>
      </h2>
      <p class="col-9 color-fg-muted my-1 tmp-pr-4">
        Build the next generation of TypeScript apps &amp; services.
      </p>
      <div class="f6 color-fg-muted mt-2">
        <span class="tmp-mr-3 d-inline-block">
          <span class="repo-language-color" style="background-color: #3178c6"></span>
          <span itemprop="programmingLanguage">TypeScript</span>
        </span>
        <a href="/Effect-TS/effect/stargazers" class="tmp-mr-3"><svg></svg> 12,345</a>
        <a href="/Effect-TS/effect/forks" class="tmp-mr-3"><svg></svg> 1,234</a>
        <span class="tmp-mr-3 d-inline-block">
          Built by
          <a href="/mikearnaldi"><img class="avatar mb-1 avatar-user" src="https://avatars.githubusercontent.com/u/1?s=40&amp;v=4" width="20" height="20" alt="@mikearnaldi" /></a>
          <a href="/tim-smart"><img class="avatar mb-1 avatar-user" src="https://avatars.githubusercontent.com/u/2?s=40&amp;v=4" width="20" height="20" alt="@tim-smart" /></a>
        </span>
        <span class="d-inline-block float-sm-right"><svg></svg> 420 stars today</span>
      </div>
    </article>
    <article class="Box-row">
      <h2 class="h3 lh-condensed">
        <a href="/minimal/no-lang" class="Link">
          <span class="text-normal">minimal /</span>
          no-lang
        </a>
      </h2>
      <div class="f6 color-fg-muted mt-2">
        <a href="/minimal/no-lang/stargazers"><svg></svg> 98</a>
        <a href="/minimal/no-lang/network/members"><svg></svg> 7</a>
      </div>
    </article>
  </div>
</div>
`

it.effect("parses GitHub Trending HTML including entities, counts, and optional fields", () =>
  Effect.gen(function* () {
    const repos = yield* GitHub.parseTrendingHtml(sampleTrendingHtml)

    assert.strictEqual(repos.length, 2)
    assert.deepStrictEqual(repos[0], {
      author: "Effect-TS",
      name: "effect",
      url: "https://github.com/Effect-TS/effect",
      description: "Build the next generation of TypeScript apps & services.",
      language: Option.some("TypeScript"),
      languageColor: Option.some("#3178c6"),
      stars: 12345,
      forks: 1234,
      currentPeriodStars: Option.some(420),
      builtBy: [
        {
          username: "mikearnaldi",
          href: "https://github.com/mikearnaldi",
          avatar: "https://avatars.githubusercontent.com/u/1?s=40&v=4"
        },
        {
          username: "tim-smart",
          href: "https://github.com/tim-smart",
          avatar: "https://avatars.githubusercontent.com/u/2?s=40&v=4"
        }
      ]
    })
    assert.deepStrictEqual(repos[1], {
      author: "minimal",
      name: "no-lang",
      url: "https://github.com/minimal/no-lang",
      description: "",
      language: Option.none(),
      languageColor: Option.none(),
      stars: 98,
      forks: 7,
      currentPeriodStars: Option.none(),
      builtBy: []
    })
  })
)

it.effect("fails with TrendingHtmlMissingRowsError when Trending HTML contains no rows or empty-state banner", () =>
  Effect.gen(function* () {
    const error = yield* GitHub.parseTrendingHtml("<html><body><h1>Moved</h1></body></html>").pipe(Effect.flip)

    assert.strictEqual(error._tag, "TrendingHtmlMissingRowsError")
  })
)

it.effect("returns empty list when GitHub Trending reports no repositories for a language", () =>
  Effect.gen(function* () {
    const repos = yield* GitHub.parseTrendingHtml(
      "<div>It looks like we don't have any trending repositories for your choices.</div>"
    )

    assert.deepStrictEqual(repos, [])
  })
)

it.effect("decodes GitHub Search API JSON response with Linguist colors", () =>
  Effect.gen(function* () {
    const repos = yield* GitHub.decodeSearchResponse({
      items: [
        {
          name: "trendcat",
          html_url: "https://github.com/ergenekonyigit/trendcat",
          description: null,
          language: "TypeScript",
          stargazers_count: 150,
          forks_count: 12,
          owner: {
            login: "ergenekonyigit",
            html_url: "https://github.com/ergenekonyigit",
            avatar_url: "https://avatars.githubusercontent.com/u/10?v=4"
          }
        }
      ]
    })

    assert.strictEqual(repos.length, 1)
    assert.deepStrictEqual(repos[0]?.languageColor, Option.some("#3178c6"))
    assert.deepStrictEqual(repos[0]?.currentPeriodStars, Option.none())
  })
)

it("builds Search API URLs with UTC cutoff dates and language qualifiers", () => {
  const nowMs = Date.UTC(2026, 11, 14, 12, 0, 0)
  const url = GitHub.searchApiUrl({ language: "c%23", since: "weekly", nowMs })

  assert.ok(url.includes("created%3A%3E%3D2026-12-07"))
  assert.ok(url.includes("language%3A%22C%23%22"))
  assert.ok(url.includes("sort=stars"))
})

it.effect("GitHubClient returns Trending HTML data when github.com/trending succeeds", () =>
  Effect.gen(function* () {
    yield* TestClock.setTime(1_700_000_000_000)

    const fakeHttp = HttpClient.make((request) =>
      Effect.succeed(
        HttpClientResponse.fromWeb(request, new globalThis.Response(sampleTrendingHtml, { status: 200 }))
      )
    )

    const feed = yield* GitHubClient.use((client) =>
      client.fetchTrending({ language: "typescript", since: "daily" })
    ).pipe(
      Effect.provide(GitHubClient.layer),
      Effect.provide(Layer.succeed(HttpClient.HttpClient, fakeHttp))
    )

    assert.strictEqual(feed.source, "trending")
    assert.strictEqual(feed.fetchedAtMs, 1_700_000_000_000)
    assert.strictEqual(feed.repos.length, 2)
  })
)

it.effect("GitHubClient falls back to Search API when Trending HTML fails (e.g. CORS)", () =>
  Effect.gen(function* () {
    yield* TestClock.setTime(Date.UTC(2026, 11, 14, 12, 0, 0))
    const seenUrls: Array<string> = []

    const fakeHttp = HttpClient.make((request) => {
      seenUrls.push(request.url)
      if (request.url.startsWith("https://github.com/trending")) {
        return Effect.fail(
          new HttpClientError.HttpClientError({
            reason: new HttpClientError.TransportError({ request, description: "CORS blocked" })
          })
        )
      }
      return Effect.succeed(
        HttpClientResponse.fromWeb(
          request,
          new globalThis.Response(
            JSON.stringify({
              items: [
                {
                  name: "fallback-repo",
                  html_url: "https://github.com/acme/fallback-repo",
                  description: "From Search API",
                  language: "Rust",
                  stargazers_count: 55,
                  forks_count: 4,
                  owner: {
                    login: "acme",
                    html_url: "https://github.com/acme",
                    avatar_url: "https://avatars.githubusercontent.com/u/99?v=4"
                  }
                }
              ]
            }),
            { status: 200, headers: { "content-type": "application/json" } }
          )
        )
      )
    })

    const feed = yield* GitHubClient.use((client) =>
      client.fetchTrending({ language: "rand", since: "weekly" })
    ).pipe(
      Effect.provide(GitHubClient.layer),
      Effect.provide(Layer.succeed(HttpClient.HttpClient, fakeHttp))
    )

    assert.strictEqual(feed.source, "search")
    assert.isTrue(Option.isSome(feed.resolvedLanguage))
    assert.strictEqual(feed.repos[0]?.name, "fallback-repo")
    assert.deepStrictEqual(feed.repos[0]?.languageColor, Option.some("#dea584"))
    assert.strictEqual(seenUrls.length, 2)
  })
)

it.effect("GitHubClient reports GitHubRateLimitedError when both sources fail with 403", () =>
  Effect.gen(function* () {
    const fakeHttp = HttpClient.make((request) =>
      Effect.succeed(
        HttpClientResponse.fromWeb(request, new globalThis.Response("rate limit", { status: 403 }))
      )
    )

    const error = yield* GitHubClient.use((client) =>
      client.fetchTrending({ language: "", since: "daily" })
    ).pipe(
      Effect.provide(GitHubClient.layer),
      Effect.provide(Layer.succeed(HttpClient.HttpClient, fakeHttp)),
      Effect.flip
    )

    assert.strictEqual(error._tag, "GitHubRateLimitedError")
    if (error._tag === "GitHubRateLimitedError") {
      assert.strictEqual(error.status, 403)
    }
    assert.ok(error.message.toLowerCase().includes("rate limit"))
  })
)

const requestUrlOf = (input: string | globalThis.URL | globalThis.Request): string => {
  if (typeof input === "string") return input
  if (input instanceof globalThis.URL) return input.toString()
  return input.url
}

it.effect("GitHubClient.makeLayer omits tracer propagation headers when disabled and supports trendingBaseUrl", () =>
  Effect.gen(function* () {
    const requests: Array<{ readonly url: string; readonly headers: globalThis.Headers }> = []

    const stubFetch: typeof globalThis.fetch = (input, init) => {
      const url = requestUrlOf(input)
      const headers = input instanceof globalThis.Request
        ? input.headers
        : new globalThis.Headers(init?.headers)
      requests.push({ url, headers })

      if (url.startsWith("http://localhost:5173/api/github-trending")) {
        return globalThis.Promise.reject(new globalThis.TypeError("Simulated CORS/network block"))
      }

      return globalThis.Promise.resolve(
        new globalThis.Response(
          JSON.stringify({ items: [] }),
          { status: 200, headers: { "content-type": "application/json" } }
        )
      )
    }

    const noTracerLayer = Layer.succeed(HttpClient.TracerPropagationEnabled, false)
    const httpLayer = Layer.provide(FetchHttpClient.layer, noTracerLayer)
    const fetchLayer = Layer.provide(httpLayer, Layer.succeed(FetchHttpClient.Fetch, stubFetch))
    const githubLayer = Layer.provide(
      GitHubClient.makeLayer({ trendingBaseUrl: "http://localhost:5173/api/github-trending" }),
      fetchLayer
    )

    const feed = yield* GitHubClient.use((client) =>
      client.fetchTrending({ language: "typescript", since: "daily" })
    ).pipe(
      Effect.provide(githubLayer),
      Effect.provideService(HttpClient.TracerPropagationEnabled, false)
    )

    assert.strictEqual(feed.source, "search")
    assert.strictEqual(requests.length, 2)
    assert.strictEqual(requests[0]?.url, "http://localhost:5173/api/github-trending/typescript?since=daily")

    const searchHeaders = requests[1]?.headers
    assert.isDefined(searchHeaders)
    assert.strictEqual(searchHeaders?.has("b3"), false)
    assert.strictEqual(searchHeaders?.has("traceparent"), false)
    assert.strictEqual(searchHeaders?.get("accept"), "application/vnd.github+json")
  })
)

it.prop(
  "builds valid GitHub trending and search URLs for any window and timestamp",
  {
    since: Preferences.GitHubSince,
    nowMs: Schema.Int.check(Schema.isBetween({ minimum: 1_577_836_800_000, maximum: 1_893_456_000_000 }))
  },
  ({ since, nowMs }) => {
    const trending = GitHub.trendingUrl({ language: "typescript", since })
    const search = GitHub.searchApiUrl({ language: "typescript", since, nowMs })

    return (
      trending.startsWith("https://github.com/trending/typescript?since=") &&
      trending.endsWith(since) &&
      search.startsWith("https://api.github.com/search/repositories?") &&
      search.includes("sort=stars") &&
      search.includes("created%3A%3E%3D")
    )
  }
)

it.effect("times out stalled GitHub Trending request at GitHubRequestTimeout and falls back to Search API", () =>
  Effect.gen(function* () {
    yield* TestClock.setTime(Date.UTC(2026, 11, 14, 12, 0, 0))

    const fakeHttp = HttpClient.make((request) => {
      if (request.url.startsWith("https://github.com/trending")) {
        return Effect.never
      }
      return Effect.succeed(
        HttpClientResponse.fromWeb(
          request,
          new globalThis.Response(JSON.stringify({ items: [] }), {
            status: 200,
            headers: { "content-type": "application/json" }
          })
        )
      )
    })

    const fiber = yield* GitHubClient.use((client) =>
      client.fetchTrending({ language: "typescript", since: "daily" })
    ).pipe(
      Effect.provide(GitHubClient.layer),
      Effect.provide(Layer.succeed(HttpClient.HttpClient, fakeHttp)),
      Effect.provideService(GitHubRequestTimeout, "5 seconds"),
      Effect.forkChild
    )

    yield* TestClock.adjust("5 seconds")
    const feed = yield* Fiber.join(fiber)

    assert.strictEqual(feed.source, "search")
    assert.strictEqual(feed.language, "typescript")
    assert.strictEqual(feed.since, "daily")
  })
)

it.effect("fails with GitHubTimeoutError when both GitHub sources exceed GitHubRequestTimeout", () =>
  Effect.gen(function* () {
    const fakeHttp = HttpClient.make(() => Effect.never)

    const fiber = yield* GitHubClient.use((client) =>
      client.fetchTrending({ language: "", since: "weekly" })
    ).pipe(
      Effect.provide(GitHubClient.layer),
      Effect.provide(Layer.succeed(HttpClient.HttpClient, fakeHttp)),
      Effect.provideService(GitHubRequestTimeout, "4 seconds"),
      Effect.flip,
      Effect.forkChild
    )

    yield* TestClock.adjust("4 seconds")
    yield* TestClock.adjust("4 seconds")
    const error = yield* Fiber.join(fiber)

    assert.strictEqual(error._tag, "GitHubTimeoutError")
    if (error._tag === "GitHubTimeoutError") {
      assert.strictEqual(error.source, "search")
      assert.strictEqual(error.timeoutMs, 4000)
    }
  })
)
