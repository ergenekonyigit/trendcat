[![Netlify Status](https://api.netlify.com/api/v1/badges/d934dd81-519b-42eb-a7d1-a97f9941bdbe/deploy-status)](https://app.netlify.com/sites/trendcat/deploys)
[![Chrome Web Store](https://img.shields.io/chrome-web-store/v/efpdjmbhdeindmfegilaloknlpfloefd?logo=google+chrome)](https://chrome.google.com/webstore/detail/trendcat/efpdjmbhdeindmfegilaloknlpfloefd)
[![Chrome Web Store Rating](https://img.shields.io/chrome-web-store/rating/efpdjmbhdeindmfegilaloknlpfloefd)](https://chrome.google.com/webstore/detail/trendcat/efpdjmbhdeindmfegilaloknlpfloefd)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Discord](https://img.shields.io/badge/Discord-Zovo-blueviolet.svg?logo=discord)](https://discord.gg/zovo)
[![Website](https://img.shields.io/badge/Website-zovo.one-blue)](https://zovo.one)

## Trendcat

> A new tab extension for GitHub and HackerNews with ClojureScript. Discover trending repositories and tech news at a glance.

## Install

- [Chrome Web Store](https://chrome.google.com/webstore/detail/trendcat/efpdjmbhdeindmfegilaloknlpfloefd)
- [Firefox Add-ons](https://addons.mozilla.org/en-US/firefox/addon/trendcat/)

## Features

- **GitHub Trending** - Browse popular repositories across all languages
- **Hacker News Feed** - Stay updated with the latest tech news
- **Dark/Light Mode** - Automatic theme based on system preferences
- **Customizable Settings** - Clock, request delay, and more

## Development


#### Dark Mode
![](dark-mode.jpg)

#### Light Mode
![](light-mode.jpg)

### Development mode

To start the Figwheel compiler, navigate to the project folder and run the following command in the terminal:

```
lein figwheel
```

Figwheel will automatically push cljs changes to the browser.
Once Figwheel starts up, you should be able to open the `public/index.html` page in the browser.

### REPL

The project is setup to start nREPL on port `7002` once Figwheel starts.
Once you connect to the nREPL, run `(cljs)` to switch to the ClojureScript REPL.

### Building for production

```
lein clean
lein package
```

### Changelog

#### **v2.4.2**

- Github api changes

#### **v2.4.1**

- Github api changes
- Fix github language color issue

#### **v2.4.0**

- Github api url changes
- Move rust to favorite languages

#### **v2.3.0**

- Word break fix

#### **v2.2.0**

- New Settings Modal
- Digital Clock Splash Screen (Optional)
- Request Delay (Optional)

#### **v2.1.0**

- Redesigned Light Theme
- New Dark Theme

#### **v2.0.0**

- New Hacker News Column

#### **v1.0.0**

- Github Trending Feed

## See Also

### Related Zovo Repositories

- [awesome-chrome-extensions-dev](https://github.com/theluckystrike/awesome-chrome-extensions-dev) - Curated list of Chrome extension development resources
- [chrome-extension-starter-mv3](https://github.com/theluckystrike/chrome-extension-starter-mv3) - Production-ready Chrome extension starter template

### Zovo Chrome Extensions

- [Zovo Tab Manager](https://chrome.google.com/webstore/detail/zovo-tab-manager) - Manage tabs efficiently
- [Zovo Focus](https://chrome.google.com/webstore/detail/zovo-focus) - Block distractions
- [Zovo Permissions Scanner](https://chrome.google.com/webstore/detail/zovo-permissions-scanner) - Check extension privacy grades

Visit [zovo.one](https://zovo.one) for more information.

## License

MIT

---

*Built by Zovo (zovo.one)*
