import * as Array from "effect/Array"
import * as Option from "effect/Option"
import { FeedState, HackerNews, Preferences } from "#domain"
import * as AppDef from "./AppDef.ts"
import * as Format from "./Format.ts"
import * as Icons from "./Icons.ts"

const initialVisibleStories = 20

const storyRow = AppDef.AppDef.fragment((h, story: HackerNews.HackerNewsStory, nowMs: number) => {
  const maybeHost = Option.flatMap(story.url, Format.extractHost)
  const commentsLabel = Format.formatComments(story.descendants)

  return h.li.key(globalThis.String(story.id)).class("tc-feed-row").children(
    h.div.class("tc-hn-row").children(
      h.div.class("tc-hn-score").attr("aria-label", `${story.score} points`).children(
        Format.formatCount(story.score)
      ),
      h.div.class("tc-hn-content").children(
        h.div.class("tc-hn-title-line").children(
          h.a.class("tc-hn-title-link").attrs({
            href: HackerNews.storyHref(story),
            target: "_blank",
            rel: "noopener noreferrer"
          }).children(story.title),
          Option.isSome(maybeHost) &&
            h.span.class("tc-hn-host").children("(", h.bdi.children(maybeHost.value), ")")
        ),
        h.div.class("tc-hn-meta").children(
          h.span.children(HackerNews.formatRelativeTime({ timeUnixSeconds: story.timeUnixSeconds, nowMs })),
          h.span.class("tc-meta-sep").attr("aria-hidden", "true").children("·"),
          h.a.class("tc-hn-comments").attrs({
            href: HackerNews.discussionUrl(story.id),
            target: "_blank",
            rel: "noopener noreferrer"
          }).children(commentsLabel),
          h.span.class("tc-meta-sep").attr("aria-hidden", "true").children("·"),
          h.span.children("by ", h.bdi.children(story.by))
        )
      )
    )
  )
})

const feedControl = AppDef.AppDef.fragment((h, selectedFeed: Preferences.HackerNewsFeed) =>
  h.div.class("tc-segmented").attrs({ role: "group", "aria-label": "Hacker News feed" }).children(
    Array.map(Preferences.hackerNewsFeedOptions, (option) =>
      h.button
        .key(option.value)
        .attr("type", "button")
        .class("tc-segmented-btn")
        .attr("aria-pressed", selectedFeed === option.value ? "true" : "false")
        .on("click", () => AppDef.AppMessage.SelectedHackerNewsFeed({ feed: option.value }))
        .children(option.label)
    )
  )
)

const skeletonRows = AppDef.AppDef.fragment((h) =>
  h.div.attr("aria-label", "Loading Hacker News stories").children(
    Array.makeBy(8, (index) =>
      h.div.key(`hn-skel-${index}`).class("tc-skeleton-row", "tc-skeleton-hn-row").children(
        h.div.class("tc-skeleton-bar", "tc-skeleton-score"),
        h.div.class("tc-hn-content", "tc-skeleton-stack").children(
          h.div.class("tc-skeleton-bar", "tc-skeleton-title"),
          h.div.class("tc-skeleton-bar", "tc-skeleton-meta")
        )
      )
    )
  )
)

const emptyState = AppDef.AppDef.fragment((h) =>
  h.div.class("tc-state-box").children(
    h.p.children("No Hacker News stories available right now."),
    h.button
      .attr("type", "button")
      .class("tc-button")
      .on("click", () => AppDef.AppMessage.RequestedRetryHackerNews())
      .children("Refresh stories")
  )
)

const storyList = AppDef.AppDef.fragment(
  (
    h,
    params: {
      readonly stories: ReadonlyArray<HackerNews.HackerNewsStory>
      readonly expanded: boolean
      readonly nowMs: number
    }
  ) => {
    const visibleStories = params.expanded
      ? params.stories
      : Array.take(params.stories, initialVisibleStories)
    const remainingCount = params.stories.length - visibleStories.length

    return h.div.children(
      h.ul.class("tc-feed-list").children(
        Array.map(visibleStories, (story) => storyRow(h, story, params.nowMs))
      ),
      remainingCount > 0 &&
        h.div.class("tc-card-footer").children(
          h.button
            .attr("type", "button")
            .class("tc-load-more-btn")
            .on("click", () => AppDef.AppMessage.ExpandedHackerNewsFeed())
            .children(Format.formatMoreStories(remainingCount))
        )
    )
  }
)

const renderStoriesCard = AppDef.AppDef.fragment(
  (
    h,
    params: {
      readonly data: HackerNews.HackerNewsFeedData
      readonly expanded: boolean
      readonly nowMs: number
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
            .on("click", () => AppDef.AppMessage.RequestedRetryHackerNews())
            .children("Retry")
        ),
      Array.isReadonlyArrayEmpty(params.data.stories)
        ? emptyState(h)
        : storyList(h, {
            stories: params.data.stories,
            expanded: params.expanded,
            nowMs: params.nowMs
          })
    )
)

export const hackerNewsPanel = AppDef.AppDef.fragment((h, model: AppDef.AppModel) => {
  const isBusy =
    FeedState.HackerNewsFeedState.is("Loading")(model.hackerNews) ||
    FeedState.HackerNewsFeedState.is("Refreshing")(model.hackerNews)

  return h.section.class("tc-column").attr("aria-labelledby", "hn-heading").children(
    h.div.class("tc-panel-header").children(
      h.div.class("tc-panel-title-group").children(
        h.h2.attrs({ id: "hn-heading" }).class("tc-panel-title").children("Hacker News")
      ),
      h.div.class("tc-panel-controls").children(feedControl(h, model.preferences.hackerNewsFeed))
    ),
    h.div.class("tc-card").attr("aria-busy", isBusy ? "true" : undefined).children(
      FeedState.HackerNewsFeedState.match(model.hackerNews, {
        Loading: () => skeletonRows(h),
        Ready: ({ data }) =>
          renderStoriesCard(h, {
            data,
            expanded: model.hackerNewsExpanded,
            nowMs: model.nowMs,
            errorMessage: undefined
          }),
        Refreshing: ({ data }) =>
          renderStoriesCard(h, {
            data,
            expanded: model.hackerNewsExpanded,
            nowMs: model.nowMs,
            errorMessage: undefined
          }),
        RefreshFailed: ({ data, message }) =>
          renderStoriesCard(h, {
            data,
            expanded: model.hackerNewsExpanded,
            nowMs: model.nowMs,
            errorMessage: message
          }),
        Failed: ({ message }) =>
          h.div.class("tc-state-box").attr("role", "alert").children(
            h.span.class("tc-state-error-icon").children(Icons.alertIcon(h)),
            h.p.children(message),
            h.button
              .attr("type", "button")
              .class("tc-button")
              .on("click", () => AppDef.AppMessage.RequestedRetryHackerNews())
              .children("Try again")
          )
      })
    )
  )
})
