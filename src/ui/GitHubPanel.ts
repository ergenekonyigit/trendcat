import * as Array from "effect/Array"
import * as Option from "effect/Option"
import { FeedState, GitHub, Languages, Preferences } from "#domain"
import * as AppDef from "./AppDef.ts"
import * as Format from "./Format.ts"
import * as Icons from "./Icons.ts"

const repoBuiltBy = AppDef.AppDef.fragment((h, contributors: ReadonlyArray<GitHub.GitHubContributor>) =>
  h.div.class("tc-repo-built-by").attr("aria-label", "Contributors").children(
    Array.map(contributors, (contributor) =>
      h.a.key(contributor.username).class("tc-avatar-link").attrs({
        href: contributor.href,
        target: "_blank",
        rel: "noopener noreferrer",
        "aria-label": contributor.username,
        title: contributor.username
      }).children(
        h.img.class("tc-avatar").attrs({
          src: contributor.avatar,
          alt: "",
          width: "20",
          height: "20",
          loading: "lazy"
        })
      )
    )
  )
)

const repoMeta = AppDef.AppDef.fragment(
  (h, repo: GitHub.GitHubRepo, since: Preferences.GitHubSince) => {
    const maybeLanguage = repo.language
    const maybeColor = repo.languageColor
    const maybePeriodStars = repo.currentPeriodStars

    return h.div.class("tc-repo-meta").children(
      Option.isSome(maybeLanguage) &&
        h.span.class("tc-meta-item").children(
          h.span.class("tc-lang-dot").style(
            Option.match(maybeColor, {
              onNone: () => ({}),
              onSome: (backgroundColor) => ({ backgroundColor })
            })
          ),
          h.bdi.children(maybeLanguage.value)
        ),
      h.a.class("tc-meta-item").attrs({
        href: `${repo.url}/stargazers`,
        target: "_blank",
        rel: "noopener noreferrer",
        "aria-label": `${Format.formatCount(repo.stars)} stars`
      }).children(Icons.starIcon(h), h.span.children(Format.formatCount(repo.stars))),
      h.a.class("tc-meta-item").attrs({
        href: `${repo.url}/forks`,
        target: "_blank",
        rel: "noopener noreferrer",
        "aria-label": `${Format.formatCount(repo.forks)} forks`
      }).children(Icons.forkIcon(h), h.span.children(Format.formatCount(repo.forks))),
      Option.isSome(maybePeriodStars) &&
        h.span.class("tc-meta-item", "tc-period-stars").children(
          Format.formatPeriodStars(maybePeriodStars.value, since)
        )
    )
  }
)

const repoRow = AppDef.AppDef.fragment(
  (h, repo: GitHub.GitHubRepo, since: Preferences.GitHubSince) =>
    h.li.key(repo.url).class("tc-feed-row").children(
      h.div.class("tc-repo-header").children(
        h.a.class("tc-repo-link").attrs({
          href: repo.url,
          target: "_blank",
          rel: "noopener noreferrer"
        }).children(
          h.bdi.children(
            h.span.class("tc-repo-author").children(`${repo.author} / `),
            h.span.class("tc-repo-name").children(repo.name)
          )
        ),
        Array.isReadonlyArrayNonEmpty(repo.builtBy) && repoBuiltBy(h, repo.builtBy)
      ),
      repo.description !== "" && h.p.class("tc-repo-description").children(repo.description),
      repoMeta(h, repo, since)
    )
)

const languageSelect = AppDef.AppDef.fragment((h, id: string, selectedLanguage: string) =>
  h.div.class("tc-select-wrap").children(
    h.label.class("sr-only").attr("for", id).children("GitHub language"),
    h.select
      .class("tc-select")
      .attrs({ id })
      .value(selectedLanguage)
      .on("change", ({ value }) => AppDef.AppMessage.SelectedGitHubLanguage({ language: value }))
      .children(
        h.option.key("all").attr("value", "").children("All languages"),
        h.option.key("rand").attr("value", "rand").children("Random"),
        h.optgroup.key("popular").attr("label", "Popular").children(
          Array.map(Languages.popularLanguages, (lang) =>
            h.option
              .key(`pop-${lang.urlParam}`)
              .attr("value", lang.urlParam)
              .children(lang.name)
          )
        ),
        h.optgroup.key("other").attr("label", "All languages").children(
          Array.map(Languages.otherLanguages, (lang) =>
            h.option
              .key(`all-${lang.urlParam}`)
              .attr("value", lang.urlParam)
              .children(lang.name)
          )
        )
      ),
    h.span.class("tc-select-chevron").attr("aria-hidden", "true").children(Icons.chevronDownIcon(h))
  )
)

const sinceControl = AppDef.AppDef.fragment((h, selectedSince: Preferences.GitHubSince) =>
  h.div.class("tc-segmented").attrs({ role: "group", "aria-label": "GitHub time range" }).children(
    Array.map(Preferences.sinceOptions, (option) =>
      h.button
        .key(option.value)
        .attr("type", "button")
        .class("tc-segmented-btn")
        .attr("aria-pressed", selectedSince === option.value ? "true" : "false")
        .on("click", () => AppDef.AppMessage.SelectedGitHubSince({ since: option.value }))
        .children(option.label)
    )
  )
)

const skeletonRows = AppDef.AppDef.fragment((h) =>
  h.div.attr("aria-label", "Loading repositories").children(
    Array.makeBy(6, (index) =>
      h.div.key(`gh-skel-${index}`).class("tc-skeleton-row").children(
        h.div.class("tc-skeleton-bar", "tc-skeleton-title"),
        h.div.class("tc-skeleton-bar", "tc-skeleton-body"),
        h.div.class("tc-skeleton-bar", "tc-skeleton-meta")
      )
    )
  )
)

const emptyState = AppDef.AppDef.fragment((h, language: string) =>
  language !== ""
    ? h.div.class("tc-state-box").children(
        h.p.children("No trending repositories matched this filter."),
        h.button
          .attr("type", "button")
          .class("tc-button")
          .on("click", () => AppDef.AppMessage.SelectedGitHubLanguage({ language: "" }))
          .children("Show all languages")
      )
    : h.div.class("tc-state-box").children(
        h.p.children("No trending repositories available right now."),
        h.button
          .attr("type", "button")
          .class("tc-button")
          .on("click", () => AppDef.AppMessage.RequestedRetryGitHub())
          .children("Refresh feeds")
      )
)

const sourceBadgeText = (data: GitHub.GitHubFeedData): Option.Option<string> => {
  if (data.source === "search") {
    return Option.match(data.resolvedLanguage, {
      onNone: () => Option.some("Search API"),
      onSome: (language) => Option.some(`Search API · ${language}`)
    })
  }

  return data.resolvedLanguage
}

const renderRepositoriesCard = AppDef.AppDef.fragment(
  (
    h,
    params: {
      readonly data: GitHub.GitHubFeedData
      readonly selectedLanguage: string
      readonly since: Preferences.GitHubSince
      readonly errorMessage: string | undefined
    }
  ) =>
    h.div.children(
      params.errorMessage !== undefined &&
        h.div.class("tc-inline-banner").attr("role", "alert").children(
          h.span.class("tc-inline-banner-msg").children(Icons.alertIcon(h), h.span.children(params.errorMessage)),
          h.button
            .attr("type", "button")
            .class("tc-button")
            .on("click", () => AppDef.AppMessage.RequestedRetryGitHub())
            .children("Retry")
        ),
      Array.isReadonlyArrayEmpty(params.data.repos)
        ? emptyState(h, params.selectedLanguage)
        : h.ul.class("tc-feed-list").children(
            Array.map(params.data.repos, (repo) => repoRow(h, repo, params.since))
          )
    )
)

export const githubPanel = AppDef.AppDef.fragment((h, model: AppDef.AppModel) => {
  const maybeBadge = FeedState.GitHubFeedState.match(model.github, {
    Loading: () => Option.none(),
    Ready: ({ data }) => sourceBadgeText(data),
    Refreshing: ({ data }) => sourceBadgeText(data),
    RefreshFailed: ({ data }) => sourceBadgeText(data),
    Failed: () => Option.none()
  })
  const isBusy =
    FeedState.GitHubFeedState.is("Loading")(model.github) ||
    FeedState.GitHubFeedState.is("Refreshing")(model.github)

  return h.section.class("tc-column").attr("aria-labelledby", "github-heading").children(
    h.div.class("tc-panel-header").children(
      h.div.class("tc-panel-title-group").children(
        h.h2.attrs({ id: "github-heading" }).class("tc-panel-title").children("GitHub"),
        Option.isSome(maybeBadge) && h.span.class("tc-source-pill").children(maybeBadge.value)
      ),
      h.div.class("tc-panel-controls").children(
        h.lazy(languageSelect, "github-language-select", model.preferences.githubLanguage),
        sinceControl(h, model.preferences.githubSince)
      )
    ),
    h.div.class("tc-card").attr("aria-busy", isBusy ? "true" : undefined).children(
      FeedState.GitHubFeedState.match(model.github, {
        Loading: () => skeletonRows(h),
        Ready: ({ data }) =>
          renderRepositoriesCard(h, {
            data,
            selectedLanguage: model.preferences.githubLanguage,
            since: model.preferences.githubSince,
            errorMessage: undefined
          }),
        Refreshing: ({ data }) =>
          renderRepositoriesCard(h, {
            data,
            selectedLanguage: model.preferences.githubLanguage,
            since: model.preferences.githubSince,
            errorMessage: undefined
          }),
        RefreshFailed: ({ data, message }) =>
          renderRepositoriesCard(h, {
            data,
            selectedLanguage: model.preferences.githubLanguage,
            since: model.preferences.githubSince,
            errorMessage: message
          }),
        Failed: ({ message }) =>
          h.div.class("tc-state-box").attr("role", "alert").children(
            h.span.class("tc-state-error-icon").children(Icons.alertIcon(h)),
            h.p.children(message),
            h.button
              .attr("type", "button")
              .class("tc-button")
              .on("click", () => AppDef.AppMessage.RequestedRetryGitHub())
              .children("Try again")
          )
      })
    )
  )
})
