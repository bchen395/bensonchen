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
