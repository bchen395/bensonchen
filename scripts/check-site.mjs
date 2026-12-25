// Checks the built site (dist/) the way a visitor would see it, on a laptop and on a phone.
// Run after `npm run build`:  npm run check
//
// It fails if:
//   - a page throws a JavaScript error, or a file it loads is missing
//   - a file path in the code or data files doesn't exist (checked case-sensitively,
//     because Vercel is case-sensitive even when a Mac isn't)
//   - a link to another page or #section on the site goes nowhere
//   - a page scrolls sideways, on a laptop or a phone
//   - an image on the page fails to load
//   - a page loses its basics: title, header with signature and nav, tab icon, one h1,
//     alt text on images, text on links, unique ids
//   - the bookmarks, love or work page shows a different number of items than its data file
//   - an entry in a data file is missing a field or has a malformed link or YouTube id
//   - the bookmarks columns stop filling a laptop screen or stop scrolling on their own,
//     or their scroll stars stop following along or dragging
//   - the front page's twinkle stops opening its list of people, by mouse or by tap
//   - the front page's heart and star, the bookmarks jump links, the love page's videos
//     or the work page's sideways strip stop working
//
// External sites are never contacted, so the check doesn't flake on someone else's outage.
import { createServer } from 'node:http'
import { readFile, readdir } from 'node:fs/promises'
import { extname, join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium, devices } from 'playwright'
import { quotes, writing, videos } from '../src/bookmarks-data.js'
import { love } from '../src/love-data.js'
import { process as workProcess } from '../src/work-data.js'

const dist = fileURLToPath(new URL('../dist/', import.meta.url))
const failures = []
const fail = (msg) => failures.push(msg)
const expect = (ok, msg) => ok || fail(msg)

// ---------- files ----------

async function listFiles(dir) {
  const out = []
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) out.push(...(await listFiles(full)))
    else out.push('/' + relative(dist, full).split(sep).join('/'))
  }
  return out
}
const files = new Set(await listFiles(dist))
const fileFor = (pathname) => {
  const p = decodeURIComponent(pathname)
  for (const candidate of [p, p.replace(/\/?$/, '/index.html'), p + '.html']) if (files.has(candidate)) return candidate
  return null
}
const pages = [...files].filter((f) => f.endsWith('.html')).sort()
for (const page of ['/index.html', '/work.html', '/cv.html', '/bookmarks.html', '/love.html'])
  expect(files.has(page), `${page} is missing from the build (check the inputs in vite.config.js)`)

// Every quoted '/some/file.ext' path in the built HTML, JS and CSS must exist.
for (const f of files) {
  if (!/\.(html|js|css)$/.test(f)) continue
  const text = await readFile(join(dist, f), 'utf8')
  for (const [, path] of text.matchAll(/["'`(]\s*(\/[\w\-./%]+\.[a-zA-Z0-9]{2,5})(?=[?#"'`)])/g)) {
    if (path.startsWith('//')) continue
    expect(fileFor(path.split(/[?#]/)[0]), `${f} points to ${path}, which doesn't exist`)
  }
}

// ---------- data files ----------

const isHttps = (u) => { try { return new URL(u).protocol === 'https:' } catch { return false } }
quotes.forEach((q, i) => expect(q.text?.trim() && q.author?.trim(), `bookmarks quote #${i + 1} needs both text and author`))
writing.forEach((w, i) => {
  expect(w.title?.trim(), `bookmarks writing #${i + 1} needs a title`)
  expect(Boolean(w.url) !== Boolean(w.src), `bookmarks writing #${i + 1} needs exactly one of url or src`)
  if (w.url) expect(isHttps(w.url), `bookmarks writing #${i + 1} has a malformed url: ${w.url}`)
})
videos.forEach((v, i) => {
  expect(/^[\w-]{11}$/.test(v.embedId ?? ''), `bookmarks video #${i + 1} has a malformed YouTube id: ${v.embedId} (use the 11 characters after watch?v=)`)
  expect(v.title?.trim(), `bookmarks video #${i + 1} needs a title`)
})
const videoIds = videos.map((v) => v.embedId)
expect(new Set(videoIds).size === videoIds.length, 'bookmarks has the same YouTube video twice')
love.forEach((item, i) => {
  const n = `love item #${i + 1}`
  expect(['image', 'video', 'writing'].includes(item.kind), `${n} has unknown kind "${item.kind}"`)
  if (item.kind !== 'writing') expect(item.src, `${n} needs a src`)
  if (item.kind === 'video') expect(item.poster, `${n} needs a poster image`)
  if (item.kind === 'writing') expect(item.title && Array.isArray(item.text) && item.text.length, `${n} needs a title and text paragraphs`)
})
workProcess.forEach((s, i) => expect(s.stage?.trim(), `work process step #${i + 1} needs a stage name`))

// ---------- serve dist/ strictly: a missing file is a 404, never a fallback page ----------

const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.ico': 'image/x-icon',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.mp4': 'video/mp4', '.webp': 'image/webp' }
const server = createServer(async (req, res) => {
  const file = fileFor(new URL(req.url, 'http://x').pathname)
  if (!file) return res.writeHead(404).end()
  res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' })
  res.end(await readFile(join(dist, file)))
})
await new Promise((r) => server.listen(0, '127.0.0.1', r))
const origin = `http://127.0.0.1:${server.address().port}`
const browser = await chromium.launch()

const viewports = {
  laptop: { viewport: { width: 1280, height: 800 } },
  phone: devices['iPhone 13'],
}

// A browser tab that blocks outside sites and reports errors and missing files.
async function open(label, path, contextOptions = {}) {
  const context = await browser.newContext(contextOptions)
  const page = await context.newPage()
  await page.route('**/*', (route) => (route.request().url().startsWith(origin) ? route.continue() : route.abort()))
  page.on('pageerror', (err) => fail(`${label}: JavaScript error: ${err.message}`))
  page.on('console', (msg) => {
    const where = msg.location().url ?? ''
    if (msg.type() === 'error' && (where === '' || where.startsWith(origin)) && !/ERR_FAILED|net::|status of 404/.test(msg.text()))
      fail(`${label}: console error: ${msg.text()}`)
  })
  page.on('response', (r) => {
    if (r.url().startsWith(origin) && r.status() >= 400) fail(`${label}: ${new URL(r.url()).pathname} returned ${r.status()}`)
  })
  await page.goto(origin + path, { waitUntil: 'networkidle' })
  return { page, close: () => context.close() }
}

// Scroll top to bottom so lazy images and videos start loading, then wait for the images.
// (Not "network idle": looping videos keep the network busy.)
async function scrollThrough(page) {
  await page.evaluate(async () => {
    for (let y = 0; y < document.documentElement.scrollHeight; y += innerHeight / 2) {
      scrollTo(0, y)
      await new Promise((r) => setTimeout(r, 50))
    }
    scrollTo(0, 0)
  })
  await page
    .waitForFunction(() => [...document.images].every((i) => i.complete), null, { timeout: 5000 })
    .catch(() => {}) // anything still loading is reported as a broken image below
}

// ---------- every page, on a laptop and a phone ----------

const linkTargets = new Map() // internal link -> page it appeared on
for (const path of pages) {
  for (const [device, options] of Object.entries(viewports)) {
    const label = `${path} (${device})`
    const { page, close } = await open(label, path, options)
    await scrollThrough(page)
    const r = await page.evaluate(() => {
      const text = (el) => (el.getAttribute('aria-label') || el.textContent || el.querySelector('img[alt]')?.alt || '').trim()
      const ids = [...document.querySelectorAll('[id]')].map((e) => e.id)
      return {
        sideways: document.documentElement.scrollWidth - innerWidth,
        title: document.title.trim(),
        lang: document.documentElement.lang,
        viewport: !!document.querySelector('meta[name=viewport]'),
        favicon: !!document.querySelector('link[rel~=icon]'),
        h1: document.querySelectorAll('h1').length,
        home: !!document.querySelector('header .home-link[href="/"] img[alt]'),
        nav: [...document.querySelectorAll('header .nav a')].map((a) => a.getAttribute('href')),
        brokenImages: [...document.images]
          .filter((i) => i.src.startsWith(location.origin) && !(i.complete && i.naturalWidth > 0))
          .map((i) => new URL(i.src).pathname),
        noAlt: [...document.images].filter((i) => !i.hasAttribute('alt')).map((i) => i.src),
        noText: [...document.querySelectorAll('a[href]')].filter((a) => !text(a)).map((a) => a.getAttribute('href')),
        unsafeBlank: [...document.querySelectorAll('a[target=_blank]')].filter((a) => !/noopener/.test(a.rel)).map((a) => a.getAttribute('href')),
        dupIds: ids.filter((id, i) => ids.indexOf(id) !== i),
        links: [...document.querySelectorAll('a[href]')].map((a) => a.href),
      }
    })
    expect(r.sideways <= 1, `${label}: page scrolls sideways by ${r.sideways}px`)
    expect(r.title, `${label}: missing <title>`)
    expect(r.lang, `${label}: missing <html lang>`)
    expect(r.viewport, `${label}: missing viewport meta tag, so phones show it zoomed out`)
    expect(r.favicon, `${label}: missing tab icon link`)
    expect(r.h1 === 1, `${label}: has ${r.h1} <h1> headings, expected 1`)
    expect(r.home, `${label}: header is missing the signature link home`)
    expect(['/', '/work.html', '/cv.html'].every((h) => r.nav.includes(h)),
      `${label}: header nav should link about, work and cv (has ${r.nav.join(', ') || 'nothing'})`)
    for (const src of r.brokenImages) fail(`${label}: image ${src} didn't load`)
    for (const src of r.noAlt) fail(`${label}: image ${src} has no alt text`)
    for (const href of r.noText) fail(`${label}: link to ${href} has no text or label`)
    for (const href of r.unsafeBlank) fail(`${label}: link to ${href} opens a new tab without rel="noopener"`)
    for (const id of new Set(r.dupIds)) fail(`${label}: id "${id}" is used more than once`)
    for (const href of r.links) if (href.startsWith(origin)) linkTargets.set(href, path)
    await close()
  }
}

// Every link to another page on the site must land on a real page (and a real #section).
for (const [href, from] of linkTargets) {
  const url = new URL(href)
  const file = fileFor(url.pathname)
  if (!file) { fail(`${from}: link to ${url.pathname} goes nowhere`); continue }
  if (url.hash.length > 1 && file.endsWith('.html')) {
    const { page, close } = await open(`${from} → ${url.pathname}${url.hash}`, file)
    const id = decodeURIComponent(url.hash.slice(1))
    expect(await page.$(`[id="${id.replace(/"/g, '\\"')}"]`), `${from}: link to ${url.pathname}${url.hash} has no matching section`)
    await close()
  }
}

// ---------- what each page is for ----------

// Front page: the star gets a color, and the heart and star go where they should.
for (const [shape, dest] of [['.shape-star', '/bookmarks.html'], ['.shape-heart', '/love.html']]) {
  const { page, close } = await open(`/index.html ${shape}`, '/index.html', viewports.phone)
  if (shape === '.shape-star') expect(await page.$eval(shape, (s) => s.style.color), '/index.html: the star never got its random color')
  await page.click(shape)
  await page.waitForLoadState('networkidle')
  const landed = new URL(page.url()).pathname
  expect(landed === dest, `/index.html: tapping ${shape} went to ${landed}, expected ${dest}`)
  await close()
}

// Front page: the twinkle opens the list of people on hover (laptop) and on tap (phone).
{
  const { page, close } = await open('/index.html twinkle (laptop)', '/index.html', viewports.laptop)
  const people = page.locator('#people')
  expect(!(await people.isVisible()), '/index.html (laptop): the people list is open before anyone hovers the twinkle')
  await page.hover('.twinkle')
  expect(await people.isVisible(), "/index.html (laptop): hovering the twinkle doesn't show the people list")
  await people.hover()
  await page.waitForTimeout(400)
  expect(await people.isVisible(), '/index.html (laptop): the people list closes when the mouse moves onto it')
  await page.mouse.move(5, 5)
  await page.waitForTimeout(400)
  expect(!(await people.isVisible()), '/index.html (laptop): the people list stays open after the mouse leaves')
  await close()
}
{
  const { page, close } = await open('/index.html twinkle (phone)', '/index.html', viewports.phone)
  await page.tap('.twinkle')
  expect(await page.locator('#people').isVisible(), "/index.html (phone): tapping the twinkle doesn't show the people list")
  await page.tap('.twinkle')
  expect(!(await page.locator('#people').isVisible()), "/index.html (phone): tapping the twinkle again doesn't close the people list")
  await close()
}

// Bookmarks: every entry shows up, and the phone jump links reach each column.
{
  const { page, close } = await open('/bookmarks.html (phone)', '/bookmarks.html', viewports.phone)
  for (const [id, list] of [['quotes', quotes], ['writing', writing], ['videos', videos]]) {
    const shown = await page.locator(`#${id} > li`).count()
    expect(shown === list.length, `/bookmarks.html: ${id} shows ${shown} items but bookmarks-data.js has ${list.length}`)
  }
  const jumps = await page.$$eval('.jump a', (as) => as.map((a) => a.getAttribute('href')))
  expect(jumps.length === 3, `/bookmarks.html: expected 3 jump links on phones, found ${jumps.length}`)
  for (const href of jumps) {
    await page.evaluate(() => scrollTo(0, 0))
    await page.click(`.jump a[href="${href}"]`)
    await page.waitForTimeout(800) // smooth scrolling
    const top = await page.$eval(href, (el) => el.getBoundingClientRect().top).catch(() => null)
    expect(top !== null && top >= -5 && top < 300, `/bookmarks.html (phone): the ${href} jump link didn't bring that column to the top`)
  }
  await close()
}

// Bookmarks on a laptop: the page is one screen tall, and each column scrolls without moving the others.
{
  const { page, close } = await open('/bookmarks.html (laptop)', '/bookmarks.html', viewports.laptop)
  const ids = ['quotes', 'writing', 'videos']
  const state = () => page.evaluate((ids) => ({
    extra: document.documentElement.scrollHeight - innerHeight,
    bottoms: ids.map((id) => Math.round(document.getElementById(id).getBoundingClientRect().bottom)),
    footer: Math.round(document.querySelector('.foot').getBoundingClientRect().top),
    scrolled: ids.map((id) => document.getElementById(id).scrollTop),
  }), ids)
  const start = await state()
  expect(start.extra <= 1, `/bookmarks.html (laptop): the page is ${start.extra}px taller than the screen`)
  expect(start.bottoms.every((b) => Math.abs(b - start.footer) <= 2), '/bookmarks.html (laptop): the columns don\'t all reach the footer')
  for (const [i, id] of ids.entries()) {
    const before = (await state()).scrolled
    await page.hover(`#${id}`)
    await page.mouse.wheel(0, 300)
    await page.waitForTimeout(500)
    const after = (await state()).scrolled
    expect(after.every((y, j) => (j === i ? y > before[j] : y === before[j])), `/bookmarks.html (laptop): the ${id} column doesn't scroll on its own`)
    // its three stars follow along, and dragging them back up returns the column to the top
    const box = () => page.locator(`#${id} + .scroll-stars`).boundingBox()
    const stars = await box()
    const columnTop = await page.$eval(`#${id}`, (el) => el.getBoundingClientRect().top)
    expect(stars && stars.y > columnTop + 5, `/bookmarks.html (laptop): the ${id} scroll stars don't move with the column`)
    if (!stars) continue
    await page.mouse.move(stars.x + stars.width / 2, stars.y + stars.height / 2)
    await page.mouse.down()
    await page.mouse.move(stars.x + stars.width / 2, 0, { steps: 4 })
    await page.mouse.up()
    expect((await state()).scrolled[i] === 0, `/bookmarks.html (laptop): dragging the ${id} scroll stars doesn't scroll the column`)
  }
  await close()
}

// Love: every item shows up, videos load as you scroll and play, and still work with reduced motion.
for (const motion of ['no-preference', 'reduce']) {
  const label = `/love.html (phone, reduced motion: ${motion})`
  const { page, close } = await open(label, '/love.html', { ...viewports.phone, reducedMotion: motion })
  const shown = await page.locator('#love > .love-item').count()
  expect(shown === love.length, `${label}: shows ${shown} items but love-data.js has ${love.length}`)
  await scrollThrough(page)
  const vids = await page.$$eval('#love video', (vs) => vs.map((v) => ({ src: v.getAttribute('src'), controls: v.controls })))
  expect(vids.length === love.filter((i) => i.kind === 'video').length, `${label}: wrong number of videos`)
  vids.forEach((v, i) => {
    expect(v.src, `${label}: video #${i + 1} never started loading after scrolling to it`)
    if (motion === 'reduce') expect(v.controls, `${label}: video #${i + 1} has no play controls`)
  })
  if (motion === 'no-preference' && vids.length) {
    await page.locator('#love video').first().scrollIntoViewIfNeeded()
    await page.waitForTimeout(1000)
    expect(await page.$eval('#love video', (v) => !v.paused), `${label}: the first video doesn't play when it's on screen`)
  }
  await close()
}

// Work: one frame per process step, and the strip scrolls sideways on a phone.
{
  const { page, close } = await open('/work.html (phone)', '/work.html', viewports.phone)
  const frames = await page.locator('#process > .frame').count()
  expect(frames === workProcess.length, `/work.html: process strip shows ${frames} frames but work-data.js has ${workProcess.length}`)
  const strip = await page.$eval('#process', (s) => ({ scroll: s.scrollWidth, width: s.clientWidth }))
  expect(strip.scroll > strip.width, '/work.html (phone): the process strip should scroll sideways but fits or is cut off')
  await close()
}

await browser.close()
server.close()

if (failures.length) {
  const unique = [...new Set(failures)]
  console.error(`Site check failed (${unique.length}):\n` + unique.map((f) => '  - ' + f).join('\n'))
  process.exit(1)
}
console.log(
  `Site check passed: ${pages.length} pages on laptop and phone, ${linkTargets.size} internal links, ${files.size} files, ` +
    `${quotes.length + writing.length + videos.length} bookmarks, ${love.length} love items.`,
)
