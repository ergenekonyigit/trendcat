import * as Array from "effect/Array"
import * as Option from "effect/Option"
import * as Schema from "effect/Schema"
import { Dialog } from "effect/ui/kit"
import { Preferences } from "#domain"
import * as AppDef from "./AppDef.ts"
import * as Icons from "./Icons.ts"

const parseDelay = (raw: string): AppDef.AppMessage | undefined => {
  const parsed = globalThis.Number.parseInt(raw, 10)
  const maybeDelay = Schema.decodeUnknownOption(Preferences.RequestDelaySeconds)(parsed)

  return Option.isSome(maybeDelay)
    ? AppDef.AppMessage.SelectedRequestDelay({ delaySeconds: maybeDelay.value })
    : undefined
}

const splashScreenField = AppDef.AppDef.fragment((h, enabled: boolean) =>
  h.div.class("tc-setting-group").children(
    h.span.class("tc-setting-label").children("Splash screen"),
    h.label.class("tc-checkbox-row").attr("for", "splash-clock-checkbox").children(
      h.input
        .class("tc-checkbox")
        .attrs({ id: "splash-clock-checkbox", type: "checkbox" })
        .checked(enabled)
        .on("change", ({ checked }) =>
          AppDef.AppMessage.ToggledSplashClock({ enabled: checked })
        ),
      h.span.children("Show digital clock on new tab")
    )
  )
)

const requestDelayField = AppDef.AppDef.fragment((h, delaySeconds: Preferences.RequestDelaySeconds) =>
  h.div.class("tc-setting-group").children(
    h.label.class("tc-setting-label").attr("for", "request-delay-select").children(
      "Refresh interval"
    ),
    h.div.class("tc-select-wrap", "tc-select-wrap-full").children(
      h.select
        .class("tc-select", "tc-select-full")
        .attrs({ id: "request-delay-select" })
        .value(globalThis.String(delaySeconds))
        .on("change", ({ value }) => parseDelay(value))
        .children(
          Array.map(Preferences.delayOptions, (option) =>
            h.option
              .key(globalThis.String(option.value))
              .attr("value", globalThis.String(option.value))
              .selected(delaySeconds === option.value)
              .children(option.label)
          )
        ),
      h.span.class("tc-select-chevron").attr("aria-hidden", "true").children(Icons.chevronDownIcon(h))
    )
  )
)

const appearanceField = AppDef.AppDef.fragment((h, theme: Preferences.ThemeMode) =>
  h.div.class("tc-setting-group").children(
    h.span.class("tc-setting-label").children("Appearance"),
    h.div.class("tc-segmented").attrs({ role: "group", "aria-label": "Theme" }).children(
      h.button
        .attr("type", "button")
        .class("tc-segmented-btn")
        .attr("aria-pressed", theme === "light" ? "true" : "false")
        .on("click", () =>
          theme === "dark" ? AppDef.AppMessage.ToggledTheme() : undefined
        )
        .children("Light"),
      h.button
        .attr("type", "button")
        .class("tc-segmented-btn")
        .attr("aria-pressed", theme === "dark" ? "true" : "false")
        .on("click", () =>
          theme === "light" ? AppDef.AppMessage.ToggledTheme() : undefined
        )
        .children("Dark")
    )
  )
)

const keyboardShortcutsBox = AppDef.AppDef.fragment((h) =>
  h.div.class("tc-shortcuts-box").attr("aria-label", "Keyboard shortcuts").children(
    h.span.class("tc-shortcut-item").children(h.kbd.class("tc-kbd").children("R"), "Refresh"),
    h.span.class("tc-shortcut-item").children(h.kbd.class("tc-kbd").children("T"), "Theme"),
    h.span.class("tc-shortcut-item").children(h.kbd.class("tc-kbd").children(","), "Settings")
  )
)

export const settingsDialog = AppDef.AppDef.fragment((h, model: AppDef.AppModel) =>
  h.span.style({ display: "contents" }).children(
    Dialog(h, {
      key: "settings-dialog",
      props: {
        open: model.settingsOpen
      },
      onEmit: {
        RequestedOpen: () => AppDef.AppMessage.OpenedSettings(),
        RequestedClose: () => AppDef.AppMessage.ClosedSettings(),
        Settled: () => undefined
      },
      view: (dialog) =>
        h.span.style({ display: "contents" }).children(
          dialog.trigger(
            h.button.class("tc-icon-button").attrs({
              type: "button",
              "aria-label": "Settings",
              title: "Settings (,)"
            })
          ).children(Icons.settingsIcon(h)),
          dialog.portal(h.div)?.children(
            dialog.backdrop(h.div.class("tc-dialog-backdrop")),
            dialog.viewport(h.div.class("tc-dialog-viewport")).children(
              dialog.popup(h.div.class("tc-dialog-popup")).children(
                h.div.class("tc-dialog-header").children(
                  dialog.title(h.h2.class("tc-dialog-title")).children("Settings"),
                  dialog.close(
                    h.button.class("tc-icon-button").attrs({ type: "button", "aria-label": "Close settings" })
                  ).children(Icons.closeIcon(h))
                ),
                h.div.class("tc-settings-body").children(
                  splashScreenField(h, model.preferences.splashClock),
                  requestDelayField(h, model.preferences.requestDelaySeconds),
                  appearanceField(h, model.preferences.theme),
                  keyboardShortcutsBox(h)
                )
              )
            )
          )
        )
    })
  )
)
