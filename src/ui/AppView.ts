import * as Option from "effect/Option"
import { FeedState } from "#domain"
import * as AppDef from "./AppDef.ts"
import * as Format from "./Format.ts"
import * as GitHubPanel from "./GitHubPanel.ts"
import * as HackerNewsPanel from "./HackerNewsPanel.ts"
import * as Icons from "./Icons.ts"
import * as SettingsDialog from "./SettingsDialog.ts"

const isRefreshing = (model: AppDef.AppModel): boolean =>
  FeedState.GitHubFeedState.is("Refreshing")(model.github) ||
  FeedState.HackerNewsFeedState.is("Refreshing")(model.hackerNews)

const githubFetchedAtMs = (state: FeedState.GitHubFeedState): Option.Option<number> =>
  FeedState.GitHubFeedState.match(state, {
    Loading: () => Option.none(),
    Ready: ({ data }) => Option.some(data.fetchedAtMs),
    Refreshing: ({ data }) => Option.some(data.fetchedAtMs),
    RefreshFailed: ({ data }) => Option.some(data.fetchedAtMs),
    Failed: () => Option.none()
  })

const hackerNewsFetchedAtMs = (state: FeedState.HackerNewsFeedState): Option.Option<number> =>
  FeedState.HackerNewsFeedState.match(state, {
    Loading: () => Option.none(),
    Ready: ({ data }) => Option.some(data.fetchedAtMs),
    Refreshing: ({ data }) => Option.some(data.fetchedAtMs),
    RefreshFailed: ({ data }) => Option.some(data.fetchedAtMs),
    Failed: () => Option.none()
  })

const latestFetchedAtMs = (model: AppDef.AppModel): Option.Option<number> =>
  Option.orElse(githubFetchedAtMs(model.github), () => hackerNewsFetchedAtMs(model.hackerNews))

const topHeader = AppDef.AppDef.fragment((h, model: AppDef.AppModel) => {
  const refreshing = isRefreshing(model)
  const maybeUpdated = latestFetchedAtMs(model)
  const isDark = model.preferences.theme === "dark"
  const refreshTitle = Option.match(maybeUpdated, {
    onNone: () => "Refresh feeds (R)",
    onSome: (fetchedAtMs) =>
      `Refresh feeds (R) · ${Format.formatUpdatedAgo({ fetchedAtMs, nowMs: model.nowMs })}`
  })

  return h.header.class("tc-header").children(
    h.div.class("tc-header-inner").children(
      h.div.class("tc-brand").children(
        h.h1.class("tc-brand-title").children("trendcat")
      ),
      h.div.class("tc-header-actions").children(
        h.button
          .attr("type", "button")
          .class("tc-icon-button")
          .disabled(refreshing)
          .attrs({
            "aria-label": refreshing ? "Refreshing feeds" : "Refresh feeds",
            title: refreshTitle
          })
          .on("click", () => AppDef.AppMessage.RequestedRefreshAll())
          .children(Icons.refreshIcon(h, refreshing)),
        SettingsDialog.settingsDialog(h, model),
        h.button
          .attr("type", "button")
          .class("tc-icon-button")
          .attrs({
            "aria-label": isDark ? "Switch to light theme" : "Switch to dark theme",
            title: isDark ? "Light theme (T)" : "Dark theme (T)"
          })
          .on("click", () => AppDef.AppMessage.ToggledTheme())
          .children(isDark ? Icons.sunIcon(h) : Icons.moonIcon(h)),
        h.a.class("tc-icon-button").attrs({
          href: "https://github.com/ergenekonyigit/trendcat",
          target: "_blank",
          rel: "noopener noreferrer",
          "aria-label": "Trendcat on GitHub",
          title: "Trendcat on GitHub"
        }).children(Icons.githubMarkIcon(h))
      )
    )
  )
})

const splashClockView = AppDef.AppDef.fragment((h, model: AppDef.AppModel) =>
  h.main
    .class("tc-splash")
    .on("pointermove", () => AppDef.AppMessage.DismissedSplash())
    .on("click", () => AppDef.AppMessage.DismissedSplash())
    .children(
      h.time.class("tc-splash-time").children(Format.formatClockTime(model.nowMs)),
      h.p.class("tc-splash-date").children(Format.formatClockDate(model.nowMs))
    )
)

const dashboardView = AppDef.AppDef.fragment((h, model: AppDef.AppModel) =>
  h.div.children(
    h.a.class("tc-skip-link").attr("href", "#feeds").children("Skip to feeds"),
    topHeader(h, model),
    h.main.attrs({ id: "feeds" }).class("tc-main").children(
      h.div.class("tc-columns").children(
        GitHubPanel.githubPanel(h, model),
        HackerNewsPanel.hackerNewsPanel(h, model)
      )
    )
  )
)

export const view = AppDef.AppDef.view((h, model) =>
  h.div.children(
    AppDef.ViewPhase.match(model.phase, {
      SplashClock: () => splashClockView(h, model),
      Dashboard: () => dashboardView(h, model)
    }),
    h.div.class("sr-only").attrs({ role: "status", "aria-live": "polite" }).children(model.announcement)
  )
)
