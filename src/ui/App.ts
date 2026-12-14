import * as Clock from "effect/Clock"
import * as Stream from "effect/Stream"
import { Subscription } from "effect/ui"
import { HtmlSubscription } from "effect/ui/html"
import * as AppDef from "./AppDef.ts"
import * as AppUpdate from "./AppUpdate.ts"
import * as AppView from "./AppView.ts"

const subscriptions = ({
  model
}: {
  readonly model: AppDef.AppModel
}): ReadonlyArray<Subscription.Subscription<AppDef.AppMessage> | false> => {
  if (AppDef.ViewPhase.is("SplashClock")(model.phase)) {
    return [
      Subscription.make(
        "clock-tick",
        Stream.tick("1 second").pipe(
          Stream.mapEffect(() => Clock.currentTimeMillis),
          Stream.map((nowMs) => AppDef.AppMessage.TickedClock({ nowMs }))
        )
      ),
      HtmlSubscription.onDocument("keydown", () => AppDef.AppMessage.DismissedSplash())
    ]
  }

  return [
    !model.settingsOpen &&
      HtmlSubscription.shortcuts([
        { key: "r", message: AppDef.AppMessage.RequestedRefreshAll() },
        { key: "t", message: AppDef.AppMessage.ToggledTheme() },
        { key: ",", message: AppDef.AppMessage.OpenedSettings() }
      ])
  ]
}

export const App = AppDef.AppDef.make({
  init: AppUpdate.init,
  update: AppUpdate.update,
  view: AppView.view,
  subscriptions
})
