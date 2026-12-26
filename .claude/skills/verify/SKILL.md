# Verifying this site

Static Vite site (vanilla JS). The surface is browser pixels + pointer interaction.

Pages: index (bio + heart/star doors), work, cv, bookmarks (star), love (heart: quotes, writing, videos).
Content lives in data files: src/bookmarks-data.js, src/love-data.js, src/work-data.js.

## Build & launch

```bash
npm run dev          # dev server on http://localhost:5173 (run in background)
npm run build        # production build to dist/
npm run check        # after build: every page on laptop + phone; see the list at the top of scripts/check-site.mjs
```

## Drive it

`npm run check` runs in CI on every PR. When you add a page, a data file or a new interaction, add a check for it in scripts/check-site.mjs. For how anything looks, drive with Playwright (`require('playwright')`, `chromium.launch()`).

Flows worth driving:

- Top nav (about · work · cv) and the signature link work on every page.
- Front page: click the heart → /love.html, the star → /bookmarks.html. The star is a random color on each load.
- Work page: Catch Up Column screenshots (src/work-data.js) sit three across, two on a phone, uncropped. With an empty list, no gap or frame shows.

## Gotchas

- YouTube thumbnails (i.ytimg.com) may be blocked in sandboxed environments; that's not a site bug.
