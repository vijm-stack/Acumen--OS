# Acumen prototype

Clickable prototype of the redesigned Acumen experience, built from the Acumen OS Figma file. Synthetic data only, no backend.

**Flow:** SSO login → Home → Explore a market → agent chat with sticky filters, pinned messages, notifications and a full-analysis panel.

## Run

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # type-checks, then builds to dist/
```

Sign in with any company-style email (personal domains such as gmail are rejected on purpose).

## Where things live

| Path | What |
|---|---|
| `src/Login.tsx` | SSO screen and animated backdrop |
| `src/Home.tsx` | Home: composer, examples, resume card |
| `src/Chat.tsx` | Chat, result cards, filter bar and popover, pinned tray, analysis drawer |
| `src/Shell.tsx` | Sidebar, header, notifications, toasts |
| `src/store.tsx` | App state and the scripted agent replies |
| `src/data.ts` | Mock market model driven by the filters |
| `src/styles.css` | Design tokens (from Figma) and all styles |

Routing is hash-based (`#/login`, `#/`, `#/chat/<id>`) so it works on static hosting.

## Deploy

Pushing to `main` runs `.github/workflows/pages.yml`, which builds and publishes to GitHub Pages. In the repo settings, set Pages source to **GitHub Actions** once.
