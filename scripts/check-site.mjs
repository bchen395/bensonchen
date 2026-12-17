// Checks the built site (dist/) the way a visitor would see it.
// Fails if any page throws a JavaScript error, any local file it loads is missing,
// any link to another page on the site is broken, or any file path written in the
// code or HTML (like '/bookmarks/chucko.jpeg') doesn't exist. Paths are checked
// case-sensitively, because the live host is case-sensitive even when a Mac isn't.
// External sites are never contacted, so the check doesn't flake on someone else's outage.
//
// Run after `npm run build`:  node scripts/check-site.mjs
import { createServer } from 'node:http'
import { readFile, readdir } from 'node:fs/promises'
import { extname, join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const dist = fileURLToPath(new URL('../dist/', import.meta.url))
const failures = []
const fail = (msg) => failures.push(msg)

// Every file in dist/, as URL paths ('/love.html', '/video/concert.mp4', ...).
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
  if (files.has(p)) return p
  if (files.has(p.replace(/\/?$/, '/index.html'))) return p.replace(/\/?$/, '/index.html')
  if (files.has(p + '.html')) return p + '.html'
  return null
}
const pages = [...files].filter((f) => f.endsWith('.html'))

// 1. Every quoted '/some/file.ext' path in the built HTML, JS and CSS must exist.
for (const f of files) {
  if (!/\.(html|js|css)$/.test(f)) continue
  const text = await readFile(join(dist, f), 'utf8')
  for (const [, path] of text.matchAll(/["'`(]\s*(\/[\w\-./%]+\.[a-zA-Z0-9]{2,5})(?=[?#"'`)])/g)) {
    if (path.startsWith('//')) continue
    if (!fileFor(path.split(/[?#]/)[0])) fail(`${f} points to ${path}, which doesn't exist`)
  }
}

// 2. Serve dist/ strictly: a missing file is a 404, never a fallback page.
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.mp4': 'video/mp4', '.webp': 'image/webp' }
const server = createServer(async (req, res) => {
  const file = fileFor(new URL(req.url, 'http://x').pathname)
  if (!file) return res.writeHead(404).end()
  res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' })
  res.end(await readFile(join(dist, file)))
})
await new Promise((r) => server.listen(0, '127.0.0.1', r))
const origin = `http://127.0.0.1:${server.address().port}`

// 3. Open every page in a real browser.
const browser = await chromium.launch()
const linkTargets = new Map() // internal link -> page it appeared on
for (const pagePath of pages) {
  const page = await browser.newPage()
  await page.route('**/*', (route) => (route.request().url().startsWith(origin) ? route.continue() : route.abort()))
  page.on('pageerror', (err) => fail(`${pagePath}: JavaScript error: ${err.message}`))
  page.on('console', (msg) => {
    const where = msg.location().url ?? ''
    if (msg.type() === 'error' && (where === '' || where.startsWith(origin)) && !/ERR_FAILED|net::/.test(msg.text()))
      fail(`${pagePath}: console error: ${msg.text()}`)
  })
  page.on('response', (r) => {
    if (r.url().startsWith(origin) && r.status() >= 400) fail(`${pagePath}: ${new URL(r.url()).pathname} returned ${r.status()}`)
  })
  await page.goto(origin + pagePath, { waitUntil: 'networkidle' })
  for (const href of await page.$$eval('a[href]', (as) => as.map((a) => a.href))) {
    if (href.startsWith(origin)) linkTargets.set(href, pagePath)
  }
  await page.close()
}

// 4. Every link to another page on the site must land on a real page (and a real #section).
for (const [href, from] of linkTargets) {
  const url = new URL(href)
  const file = fileFor(url.pathname)
  if (!file) { fail(`${from}: link to ${url.pathname} goes nowhere`); continue }
  if (url.hash.length > 1 && file.endsWith('.html')) {
    const page = await browser.newPage()
    await page.route('**/*', (route) => (route.request().url().startsWith(origin) ? route.continue() : route.abort()))
    await page.goto(origin + file, { waitUntil: 'networkidle' })
    const id = decodeURIComponent(url.hash.slice(1))
    if (!(await page.$(`[id="${id.replace(/"/g, '\\"')}"]`))) fail(`${from}: link to ${url.pathname}${url.hash} has no matching section`)
    await page.close()
  }
}

await browser.close()
server.close()

if (failures.length) {
  console.error(`Site check failed (${failures.length}):\n` + [...new Set(failures)].map((f) => '  - ' + f).join('\n'))
  process.exit(1)
}
console.log(`Site check passed: ${pages.length} pages, ${linkTargets.size} internal links, ${files.size} files.`)
