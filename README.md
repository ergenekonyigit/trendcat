[![Netlify Status](https://api.netlify.com/api/v1/badges/d934dd81-519b-42eb-a7d1-a97f9941bdbe/deploy-status)](https://app.netlify.com/sites/trendcat/deploys)

## Trendcat

A New Tab browser extension and static web app showing trending GitHub repositories and top Hacker News stories side by side, built with **TypeScript**, **Effect v4.2**, and **`effect/ui`**.

## Install

- [Chrome Web Store](https://chrome.google.com/webstore/detail/trendcat/efpdjmbhdeindmfegilaloknlpfloefd)
- [Firefox Add-ons](https://addons.mozilla.org/en-US/firefox/addon/trendcat/)

### Dark Mode

![Trendcat Dark Mode](dark-mode.jpg)

### Light Mode

![Trendcat Light Mode](light-mode.jpg)

## Architecture

- **`src/domain/`**: Typed Effect `Schema` definitions, language catalog with Linguist colors, preferences, legacy v2 storage migration, GitHub Trending HTML parser (`https://github.com/trending`), GitHub Search API decoder (`https://api.github.com/search/repositories`), and Hacker News Gravity ranking.
- **`src/services/`**: Effect `Context.Service` implementations (`GitHubClient`, `HackerNewsClient`, `PreferencesStorage`, `ThemeSync`). In the browser extension (`host_permissions`), GitHub fetches official `github.com/trending` HTML directly and falls back to the CORS-enabled official GitHub Search API when direct trending requests fail in restricted web origins.
- **`src/ui/`**: Component architecture using `effect/ui` (`AppDef`, `AppUpdate`, `Commands`, `Subscriptions`) and `effect/ui/html` / `effect/ui/kit` (`Dialog`), with OKLCH CSS tokens in `src/styles/tokens.css`.
- **`src/traits/` & `traits.ts`**: Project Traits configuration powered by Google AI Studio (`gemini-decision-1` and `gemini-4-hydrogen`) plus `effect-traits` rule files and custom `oxlint` rules.

## Development

Requires Node.js >= 22.18 and `pnpm`:

```bash
pnpm install
pnpm dev
```

### Verification & Checks

```bash
pnpm typecheck   # TypeScript compiler check
pnpm lint        # effect-tsgo + oxlint type-aware & effect-traits rules
pnpm test        # oxlint rule tests + Vitest / HtmlScene / HtmlPlay suite
pnpm build       # Production Vite bundle to dist/
pnpm check       # Run all checks above in sequence
```

### Package & Load Extension (Manifest V3)

```bash
pnpm package:extensions   # Builds dist/ and creates Chrome + Firefox ZIP archives in release/
pnpm package:chrome       # Builds release/trendcat-v3.0.0-chrome.zip (Chrome, Edge, Brave)
pnpm package:firefox      # Builds release/trendcat-v3.0.0-firefox.zip (Firefox Add-ons)
```

For an existing Firefox Add-ons listing that was originally auto-assigned a GUID under Manifest V2, pass its AMO Add-on ID when packaging:

```bash
FIREFOX_ADDON_ID="{your-existing-amo-guid}" pnpm package:firefox
```

To test unpacked in your browser:

1. Run `pnpm package:extensions` (outputs `release/chrome/` and `release/firefox/`).
2. In Chrome, Edge, or Brave, open `chrome://extensions`, enable **Developer mode**, click **Load unpacked**, and select `release/chrome/`.
3. In Firefox, open `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on**, and select `release/firefox/manifest.json`.

### Traits Setup

This repository uses [Traits](https://traits.sh) and [`effect-traits`](https://github.com/devinjameson/effect-traits) (`.agents/traits/` and `oxlint/`).

To enable live Traits evaluations via the `traits` MCP server:

1. Create a Google AI Studio API key.
2. Add `GEMINI_API_KEY=<your-key>` to a Git-ignored `.env` file in the repository root (or supply `GEMINI_API_KEY` in your MCP client process environment).
3. Restart or reconnect the `traits` MCP server so it picks up the credential.

## Changelog

### **v3.0.0**

- Rewrote from ClojureScript/Reagent to TypeScript, Effect v4.2, and `effect/ui`
- Migrated browser extension manifest to Manifest V3 (`public/manifest.json`)
- Replaced broken third-party trending API with direct `https://github.com/trending` HTML parsing + official GitHub Search API fallback
- Redesigned accessible OKLCH light and dark themes, keyboard shortcuts (`R`, `T`, `,`), `Dialog`-based Settings modal, and live status announcements
- Added Traits (`GEMINI_API_KEY`) and `effect-traits` static rules (`oxlint` + `effect-tsgo`)

### **v2.4.2**

- Github api changes

### **v2.4.1**

- Github api changes
- Fix github language color issue

### **v2.4.0**

- Github api url changes
- Move rust to favorite languages

### **v2.3.0**

- Word break fix

### **v2.2.0**

- New Settings Modal
- Digital Clock Splash Screen (Optional)
- Request Delay (Optional)

### **v2.1.0**

- Redesigned Light Theme
- New Dark Theme

### **v2.0.0**

- New Hacker News Column

### **v1.0.0**

- Github Trending Feed
