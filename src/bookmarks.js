import './style.css'
import { quotes, writing, videos } from './bookmarks-data.js'

const el = (tag, className, text) => {
  const node = document.createElement(tag)
  if (className) node.className = className
  if (text) node.textContent = text
  return node
}

// one box with a caption under it; boxes that point somewhere open in a new tab
function block(face, caption, href) {
  const li = el('li', 'block')
  const wrap = href ? el('a') : el('div')
  if (href) {
    wrap.href = href
    wrap.target = '_blank'
    wrap.rel = 'noopener noreferrer'
  }
  wrap.append(face)
  if (caption) wrap.append(el('p', 'caption', caption))
  li.append(wrap)
  return li
}

const textFace = (text) => el('div', 'block-face block-text', text)

function imageFace(src, alt) {
  const face = el('div', 'block-face')
  const img = el('img')
  img.src = src
  img.alt = alt || ''
  img.loading = 'lazy'
  face.append(img)
  return face
}

const host = (url) => new URL(url).hostname.replace(/^www\./, '')

document.getElementById('quotes').append(
  ...quotes.map((q) => block(textFace(`“${q.text}”`), q.author)),
)

document.getElementById('writing').append(
  ...writing.map((w) =>
    w.url
      ? block(textFace(w.title), w.note || host(w.url), w.url)
      : block(imageFace(w.src, w.title), w.note ? `${w.title}. ${w.note}` : w.title, w.src),
  ),
)

// hqdefault always exists for a public video
document.getElementById('videos').append(
  ...videos.map((v) =>
    block(
      imageFace(`https://i.ytimg.com/vi/${v.embedId}/hqdefault.jpg`, v.title),
      v.title,
      `https://www.youtube.com/watch?v=${v.embedId}`,
    ),
  ),
)

// Each column's scrollbar is three small stars, hollow, solid, hollow. They ride down the
// column's right edge as it scrolls, and can be dragged like an ordinary scrollbar.
const star =
  '<svg viewBox="0 0 100 100"><path d="M50 6 L59.75 36 L92 36 L65.97 55.14 L76 86 L50 66.88 L24 86 L34.03 55.14 L8 36 L40.25 36 Z" /></svg>'

for (const column of document.querySelectorAll('.cols .blocks')) {
  const stars = el('div', 'scroll-stars')
  stars.setAttribute('aria-hidden', 'true') // the column itself still scrolls by wheel, touch and keyboard
  stars.innerHTML = star.repeat(3)
  column.after(stars)

  const hiddenHeight = () => column.scrollHeight - column.clientHeight
  const travel = () => column.clientHeight - stars.offsetHeight

  const place = () => {
    stars.hidden = hiddenHeight() <= 1
    if (stars.hidden) return
    const progress = Math.min(1, Math.max(0, column.scrollTop / hiddenHeight()))
    stars.style.transform = `translateY(${progress * travel()}px)`
  }
  column.addEventListener('scroll', place, { passive: true })
  new ResizeObserver(place).observe(column)

  let grab = null
  stars.addEventListener('pointerdown', (e) => {
    e.preventDefault() // don't select text while dragging
    stars.setPointerCapture(e.pointerId)
    grab = { y: e.clientY, top: column.scrollTop }
  })
  stars.addEventListener('pointermove', (e) => {
    if (grab) column.scrollTop = grab.top + ((e.clientY - grab.y) / travel()) * hiddenHeight()
  })
  stars.addEventListener('lostpointercapture', () => (grab = null))
  // the stars sit on top of the column, so pass the wheel through to it
  stars.addEventListener('wheel', (e) => column.scrollBy(0, e.deltaMode ? e.deltaY * 21 : e.deltaY), { passive: true })
}
