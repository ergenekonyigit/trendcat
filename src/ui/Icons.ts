import type { Html } from "effect/ui/html"

const outlineSvgAttrs = (size: number, viewBox = "0 0 24 24") =>
  ({
    width: `${size}`,
    height: `${size}`,
    viewBox,
    fill: "none",
    stroke: "currentColor",
    "stroke-width": "1.5",
    "stroke-linecap": "round",
    "stroke-linejoin": "round",
    "aria-hidden": "true"
  }) as const

const shapeStroke = "non-scaling-stroke" as const

export const starIcon = <M>(h: Html.H<M>, size = 14) =>
  h.svg.class("tc-icon").attrs(outlineSvgAttrs(size, "0 0 16 16")).children(
    h.polygon.attrs({
      points: "8 1.5 10.05 5.65 14.6 6.3 11.3 9.5 12.1 14.05 8 11.9 3.9 14.05 4.7 9.5 1.4 6.3 5.95 5.65 8 1.5",
      "vector-effect": shapeStroke
    })
  )

export const forkIcon = <M>(h: Html.H<M>, size = 14) =>
  h.svg.class("tc-icon").attrs(outlineSvgAttrs(size, "0 0 16 16")).children(
    h.circle.attrs({ cx: "4.5", cy: "3.5", r: "1.5", "vector-effect": shapeStroke }),
    h.circle.attrs({ cx: "11.5", cy: "3.5", r: "1.5", "vector-effect": shapeStroke }),
    h.circle.attrs({ cx: "8", cy: "12.5", r: "1.5", "vector-effect": shapeStroke }),
    h.path.attrs({ d: "M4.5 5v1.25A2.25 2.25 0 0 0 6.75 8.5h2.5A2.25 2.25 0 0 0 11.5 6.25V5", "vector-effect": shapeStroke }),
    h.line.attrs({ x1: "8", y1: "8.5", x2: "8", y2: "11", "vector-effect": shapeStroke })
  )

export const chevronDownIcon = <M>(h: Html.H<M>, size = 14) =>
  h.svg.class("tc-icon").attrs(outlineSvgAttrs(size, "0 0 16 16")).children(
    h.polyline.attrs({ points: "4 6 8 10 12 6", "vector-effect": shapeStroke })
  )

export const settingsIcon = <M>(h: Html.H<M>) =>
  h.svg.class("tc-icon").attrs(outlineSvgAttrs(18)).children(
    h.path.attrs({
      d: "M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z",
      "vector-effect": shapeStroke
    }),
    h.circle.attrs({ cx: "12", cy: "12", r: "3", "vector-effect": shapeStroke })
  )

export const sunIcon = <M>(h: Html.H<M>) =>
  h.svg.class("tc-icon").attrs(outlineSvgAttrs(18)).children(
    h.circle.attrs({ cx: "12", cy: "12", r: "4", "vector-effect": shapeStroke }),
    h.path.attrs({
      d: "M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41",
      "vector-effect": shapeStroke
    })
  )

export const moonIcon = <M>(h: Html.H<M>) =>
  h.svg.class("tc-icon").attrs(outlineSvgAttrs(18)).children(
    h.path.attrs({ d: "M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z", "vector-effect": shapeStroke })
  )

export const refreshIcon = <M>(h: Html.H<M>, spinning = false) =>
  h.svg.class("tc-icon", spinning && "tc-spinning").attrs(outlineSvgAttrs(18)).children(
    h.path.attrs({ d: "M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8", "vector-effect": shapeStroke }),
    h.path.attrs({ d: "M21 3v5h-5", "vector-effect": shapeStroke }),
    h.path.attrs({ d: "M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16", "vector-effect": shapeStroke }),
    h.path.attrs({ d: "M8 16H3v5", "vector-effect": shapeStroke })
  )

export const githubMarkIcon = <M>(h: Html.H<M>) =>
  h.svg.class("tc-icon").attrs({
    width: "18",
    height: "18",
    viewBox: "0 0 24 24",
    fill: "currentColor",
    "aria-hidden": "true"
  }).children(
    h.path.attr(
      "d",
      "M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"
    )
  )

export const alertIcon = <M>(h: Html.H<M>) =>
  h.svg.class("tc-icon").attrs(outlineSvgAttrs(16)).children(
    h.circle.attrs({ cx: "12", cy: "12", r: "10", "vector-effect": shapeStroke }),
    h.line.attrs({ x1: "12", y1: "8", x2: "12", y2: "12", "vector-effect": shapeStroke }),
    h.line.attrs({ x1: "12", y1: "16", x2: "12.01", y2: "16", "vector-effect": shapeStroke })
  )

export const closeIcon = <M>(h: Html.H<M>) =>
  h.svg.class("tc-icon").attrs(outlineSvgAttrs(18)).children(
    h.line.attrs({ x1: "18", y1: "6", x2: "6", y2: "18", "vector-effect": shapeStroke }),
    h.line.attrs({ x1: "6", y1: "6", x2: "18", y2: "18", "vector-effect": shapeStroke })
  )
