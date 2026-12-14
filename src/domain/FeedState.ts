import * as Schema from "effect/Schema"
import { UiSchema } from "effect/ui"
import * as GitHub from "./GitHub.ts"
import * as HackerNews from "./HackerNews.ts"

export const GitHubFeedState = UiSchema.TaggedEnum({
  Loading: {},
  Ready: {
    data: GitHub.GitHubFeedData
  },
  Refreshing: {
    data: GitHub.GitHubFeedData
  },
  RefreshFailed: {
    data: GitHub.GitHubFeedData,
    message: Schema.String
  },
  Failed: {
    message: Schema.String
  }
})

export type GitHubFeedState = typeof GitHubFeedState.Type

export const HackerNewsFeedState = UiSchema.TaggedEnum({
  Loading: {},
  Ready: {
    data: HackerNews.HackerNewsFeedData
  },
  Refreshing: {
    data: HackerNews.HackerNewsFeedData
  },
  RefreshFailed: {
    data: HackerNews.HackerNewsFeedData,
    message: Schema.String
  },
  Failed: {
    message: Schema.String
  }
})

export type HackerNewsFeedState = typeof HackerNewsFeedState.Type
