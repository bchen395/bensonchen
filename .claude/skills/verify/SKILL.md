# Verifying this site

Static Vite site (vanilla JS). The surface is browser pixels + pointer interaction.

Pages: index (bio + heart/star doors), work, cv, bookmarks (star), love (heart: quotes, writing, videos).
Content lives in data files: src/bookmarks-data.js, src/love-data.js, src/work-data.js.

## Build & launch

```bash
npm run dev          # dev server on http://localhost:5173 (run in background)
npm run build        # production build to dist/
```

## Drive it

No test runner. Drive with Playwright (`require('playwright')`, `chromium.launch()`).

Flows worth driving:

- Top nav (about · work · cv) and the signature link work on every page.
- Front page: click the heart → /love.html, the star → /bookmarks.html.
- After load, both `/video/*.mp4` reels are fetched in the background. Hover a shape → its `video[data-reel]` fades in and plays; leave → it pauses ~300ms later. A touch context (`hasTouch`, `isMobile`) must make zero `.mp4` requests on the front page.
- Work page: the Catch Up Column process strip scrolls sideways without making the page itself scroll sideways.

## Gotchas

- YouTube thumbnails (i.ytimg.com) may be blocked in sandboxed environments; that's not a site bug.
