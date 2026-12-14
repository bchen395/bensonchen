import './style.css'
import { bookmarks } from './bookmarks-data.js'

const list = document.getElementById('blocks')

const el = (tag, className, text) => {
  const node = document.createElement(tag)
  if (className) node.className = className
  if (text) node.textContent = text
  return node
}

// hqdefault always exists for a public video
const thumb = (id) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`

function face(item) {
  const box = el('div', 'block-face')
  if (item.kind === 'image' || item.kind === 'video') {
    const img = el('img')
    img.src = item.kind === 'image' ? item.src : thumb(item.embedId)
    img.alt = item.title || ''
    img.loading = 'lazy'
    box.append(img)
  } else {
    box.classList.add('block-text')
    box.textContent = item.kind === 'quote' ? `“${item.text}”` : item.title
  }
  return box
}

function href(item) {
  if (item.kind === 'link') return item.url
  if (item.kind === 'video') return `https://www.youtube.com/watch?v=${item.embedId}`
  if (item.kind === 'image') return item.src
  return null
}

function captionText(item) {
  if (item.kind === 'quote') return item.author
  if (item.kind === 'link') return item.note || new URL(item.url).hostname.replace(/^www\./, '')
  return item.title
}

for (const item of bookmarks) {
  const li = el('li', 'block')
  const target = href(item)
  const wrap = target ? el('a') : el('div')
  if (target) {
    wrap.href = target
    wrap.target = '_blank'
    wrap.rel = 'noopener noreferrer'
  }
  wrap.append(face(item), el('p', 'caption', captionText(item)))
  li.append(wrap)
  list.append(li)
}
