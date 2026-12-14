import * as Array from "effect/Array"
import * as DateTime from "effect/DateTime"
import * as Effect from "effect/Effect"
import { pipe } from "effect/Function"
import * as Match from "effect/Match"
import * as Option from "effect/Option"
import * as Result from "effect/Result"
import * as Schema from "effect/Schema"
import * as String from "effect/String"
import * as Languages from "./Languages.ts"
import * as Preferences from "./Preferences.ts"

export const GitHubContributor = Schema.Struct({
  username: Schema.String,
  href: Schema.String,
  avatar: Schema.String
})

export type GitHubContributor = typeof GitHubContributor.Type

export const GitHubRepo = Schema.Struct({
  author: Schema.String,
  name: Schema.String,
  url: Schema.String,
  description: Schema.String,
  language: Schema.Option(Schema.String),
  languageColor: Schema.Option(Schema.String),
  stars: Schema.Number,
  forks: Schema.Number,
  currentPeriodStars: Schema.Option(Schema.Number),
  builtBy: Schema.Array(GitHubContributor)
})

export type GitHubRepo = typeof GitHubRepo.Type

export const GitHubSource = Schema.Literals(["trending", "search"])

export type GitHubSource = typeof GitHubSource.Type

export const GitHubFeedData = Schema.Struct({
  repos: Schema.Array(GitHubRepo),
  source: GitHubSource,
  resolvedLanguage: Schema.Option(Schema.String),
  language: Schema.optionalKey(Schema.String),
  since: Schema.optionalKey(Preferences.GitHubSince),
  fetchedAtMs: Schema.Number
})

export type GitHubFeedData = typeof GitHubFeedData.Type

export class GitHubRateLimitedError extends Schema.TaggedError<GitHubRateLimitedError>()(
  "GitHubRateLimitedError",
  {
    source: GitHubSource,
    status: Schema.Number
  }
) {
  get message(): string {
    return "GitHub API rate limit reached. Try again in a few minutes."
  }
}

export class GitHubHttpStatusError extends Schema.TaggedError<GitHubHttpStatusError>()(
  "GitHubHttpStatusError",
  {
    source: GitHubSource,
    status: Schema.Number
  }
) {
  get message(): string {
    return `GitHub ${this.source} request failed with HTTP ${this.status}.`
  }
}

export class GitHubTransportError extends Schema.TaggedError<GitHubTransportError>()(
  "GitHubTransportError",
  {
    source: GitHubSource,
    detail: Schema.String
  }
) {
  get message(): string {
    return `Could not reach GitHub ${this.source}: ${this.detail}`
  }
}

export class GitHubTimeoutError extends Schema.TaggedError<GitHubTimeoutError>()(
  "GitHubTimeoutError",
  {
    source: GitHubSource,
    timeoutMs: Schema.Number
  }
) {
  get message(): string {
    return `GitHub ${this.source} request timed out after ${Math.round(this.timeoutMs / 1000)}s.`
  }
}

export class TrendingHtmlMissingRowsError extends Schema.TaggedError<TrendingHtmlMissingRowsError>()(
  "TrendingHtmlMissingRowsError",
  {
    htmlLength: Schema.Number
  }
) {
  get message(): string {
    return "GitHub Trending page did not contain repository rows"
  }
}

export class TrendingHtmlExtractionError extends Schema.TaggedError<TrendingHtmlExtractionError>()(
  "TrendingHtmlExtractionError",
  {
    articleCount: Schema.Number
  }
) {
  get message(): string {
    return "Failed to extract repository details from GitHub Trending HTML"
  }
}

export class SearchApiSchemaError extends Schema.TaggedError<SearchApiSchemaError>()(
  "SearchApiSchemaError",
  {
    detail: Schema.String
  }
) {
  get message(): string {
    return `Invalid GitHub Search API response: ${this.detail}`
  }
}

export type GitHubFetchError =
  | GitHubRateLimitedError
  | GitHubHttpStatusError
  | GitHubTransportError
  | GitHubTimeoutError

export type GitHubParseError =
  | TrendingHtmlMissingRowsError
  | TrendingHtmlExtractionError
  | SearchApiSchemaError

export type GitHubError = GitHubFetchError | GitHubParseError

const RawSearchResponse = Schema.Struct({
  items: Schema.Array(
    Schema.Struct({
      name: Schema.String,
      html_url: Schema.String,
      description: Schema.NullOr(Schema.String),
      language: Schema.NullOr(Schema.String),
      stargazers_count: Schema.Number,
      forks_count: Schema.Number,
      owner: Schema.Struct({
        login: Schema.String,
        html_url: Schema.String,
        avatar_url: Schema.String
      })
    })
  )
})

const namedHtmlEntities: globalThis.Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: "\"",
  apos: "'",
  nbsp: " "
}

const decodeHtmlEntities = (input: string): string =>
  input.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (entity, body: string) => {
    if (body.startsWith("#x") || body.startsWith("#X")) {
      const code = globalThis.Number.parseInt(body.slice(2), 16)
      return globalThis.Number.isNaN(code) ? entity : globalThis.String.fromCodePoint(code)
    }
    if (body.startsWith("#")) {
      const code = globalThis.Number.parseInt(body.slice(1), 10)
      return globalThis.Number.isNaN(code) ? entity : globalThis.String.fromCodePoint(code)
    }
    return namedHtmlEntities[body] ?? entity
  })

const stripHtmlTags = (input: string): string =>
  decodeHtmlEntities(input.replace(/<[^>]+>/g, "")).replace(/\s+/g, " ").trim()

const parseCount = (raw: string): number => {
  const digits = raw.replace(/,/g, "").trim()
  const parsed = globalThis.Number.parseInt(digits, 10)
  return globalThis.Number.isNaN(parsed) ? 0 : parsed
}

const lookbackDaysForSince = (since: Preferences.GitHubSince): number =>
  Match.value(since).pipe(
    Match.when("daily", () => 3),
    Match.when("weekly", () => 7),
    Match.when("monthly", () => 30),
    Match.exhaustive
  )

export const trendingUrl = (params: {
  readonly language: string
  readonly since: Preferences.GitHubSince
  readonly baseUrl?: string | undefined
}): string => {
  const base = params.baseUrl ?? "https://github.com/trending"
  const path = params.language === "" ? base : `${base}/${params.language}`
  return `${path}?since=${params.since}`
}

export const searchApiUrl = (params: {
  readonly language: string
  readonly since: Preferences.GitHubSince
  readonly nowMs: number
}): string => {
  const lookbackDays = lookbackDaysForSince(params.since)
  const cutoffMs = params.nowMs - lookbackDays * 86_400_000
  const cutoffDate = DateTime.formatIsoDateUtc(DateTime.makeUnsafe(cutoffMs))
  const maybeLanguageName = params.language === ""
    ? Option.none()
    : Option.map(Languages.findByUrlParam(params.language), (entry) => entry.name)
  const languageQualifier = Option.match(maybeLanguageName, {
    onNone: () => "",
    onSome: (name) => ` language:"${name}"`
  })
  const query = `created:>=${cutoffDate}${languageQualifier}`
  const searchParams = new URLSearchParams({
    q: query,
    sort: "stars",
    order: "desc",
    per_page: "25"
  })
  return `https://api.github.com/search/repositories?${searchParams.toString()}`
}

const parseRepoArticle = (articleHtml: string): Option.Option<GitHubRepo> => {
  const titleMatch = /<h2[^>]*>[\s\S]*?<a[^>]*href="\/([^"/]+)\/([^"/#?]+)"[^>]*>/i.exec(articleHtml)
  if (titleMatch === null) return Option.none()

  const author = decodeHtmlEntities(titleMatch[1] ?? "").trim()
  const name = decodeHtmlEntities(titleMatch[2] ?? "").trim()
  if (author === "" || name === "") return Option.none()

  const descMatch = /<p\b[^>]*>([\s\S]*?)<\/p>/i.exec(articleHtml)
  const description = descMatch === null ? "" : stripHtmlTags(descMatch[1] ?? "")

  const langMatch = /itemprop="programmingLanguage"[^>]*>([\s\S]*?)<\/span>/i.exec(articleHtml)
  const languageText = langMatch === null ? "" : stripHtmlTags(langMatch[1] ?? "")
  const language = String.isEmpty(languageText) ? Option.none() : Option.some(languageText)

  const colorMatch = /class="repo-language-color"[^>]*style="[^"]*background-color:\s*([^;"\s]+)/i.exec(articleHtml)
  const colorRaw = colorMatch?.[1]?.trim() ?? ""
  const languageColor = String.isEmpty(colorRaw) ? Option.none() : Option.some(colorRaw)

  const starsMatch = /href="\/[^"]+\/stargazers"[^>]*>[\s\S]*?<\/svg>([\s\S]*?)<\/a>/i.exec(articleHtml)
  const stars = starsMatch === null ? 0 : parseCount(stripHtmlTags(starsMatch[1] ?? ""))

  const forksMatch = /href="\/[^"]+\/(?:forks|network\/members)"[^>]*>[\s\S]*?<\/svg>([\s\S]*?)<\/a>/i.exec(articleHtml)
  const forks = forksMatch === null ? 0 : parseCount(stripHtmlTags(forksMatch[1] ?? ""))

  const periodMatch = /([\d,]+)\s+stars\s+(?:today|this week|this month)/i.exec(stripHtmlTags(articleHtml))
  const currentPeriodStars = periodMatch === null
    ? Option.none()
    : Option.some(parseCount(periodMatch[1] ?? "0"))

  const avatarPattern = /<a[^>]*href="(\/[^"]+)"[^>]*>\s*<img[^>]*class="[^"]*avatar-user[^"]*"[^>]*src="([^"]+)"[^>]*alt="@([^"]+)"/gi
  const builtBy: ReadonlyArray<GitHubContributor> = pipe(
    Array.fromIterable(articleHtml.matchAll(avatarPattern)),
    Array.filterMap((match) => {
      const hrefPath = decodeHtmlEntities(match[1] ?? "")
      const avatar = decodeHtmlEntities(match[2] ?? "")
      const username = decodeHtmlEntities(match[3] ?? "")
      return hrefPath !== "" && avatar !== "" && username !== ""
        ? Result.succeed({
            username,
            href: `https://github.com${hrefPath}`,
            avatar
          })
        : Result.failVoid
    })
  )

  return Option.some({
    author,
    name,
    url: `https://github.com/${author}/${name}`,
    description,
    language,
    languageColor,
    stars,
    forks,
    currentPeriodStars,
    builtBy
  })
}

export const parseTrendingHtml = (html: string): Effect.Effect<ReadonlyArray<GitHubRepo>, GitHubParseError> => {
  const articles = Array.fromIterable(html.matchAll(/<article class="Box-row"[\s\S]*?<\/article>/gi))
  if (Array.isReadonlyArrayEmpty(articles)) {
    const hasEmptyBanner = html.includes("It looks like we don't have any trending repositories")
      || html.includes("It looks like we don&rsquo;t have any trending repositories")
    return hasEmptyBanner
      ? Effect.succeed([])
      : Effect.fail(new TrendingHtmlMissingRowsError({ htmlLength: html.length }))
  }

  const repos = Array.getSomes(Array.map(articles, (match) => parseRepoArticle(match[0])))
  if (Array.isReadonlyArrayEmpty(repos)) {
    return Effect.fail(new TrendingHtmlExtractionError({ articleCount: articles.length }))
  }

  return Effect.succeed(repos)
}

export const decodeSearchResponse = (raw: unknown): Effect.Effect<ReadonlyArray<GitHubRepo>, GitHubParseError> =>
  Schema.decodeUnknownEffect(RawSearchResponse)(raw).pipe(
    Effect.map((decoded) =>
      Array.map(decoded.items, (item) => {
        const language = Option.fromNullishOr(item.language)
        const languageColor = Option.flatMap(language, Languages.colorForLanguage)
        return {
          author: item.owner.login,
          name: item.name,
          url: item.html_url,
          description: item.description ?? "",
          language,
          languageColor,
          stars: item.stargazers_count,
          forks: item.forks_count,
          currentPeriodStars: Option.none(),
          builtBy: [
            {
              username: item.owner.login,
              href: item.owner.html_url,
              avatar: item.owner.avatar_url
            }
          ]
        }
      })
    ),
    Effect.mapError((error) => new SearchApiSchemaError({ detail: error.message }))
  )
