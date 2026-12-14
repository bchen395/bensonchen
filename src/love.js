import './style.css'
import { quotes, writing, videos } from './love-data.js'

const el = (tag, className, text) => {
  const node = document.createElement(tag)
  if (className) node.className = className
  if (text) node.textContent = text
  return node
}

// one box + a caption underneath, same as the bookmarks blocks
function block(face, captionText) {
  const li = el('li', 'block')
  li.append(face)
  if (captionText) li.append(el('p', 'caption', captionText))
  return li
}

function textFace(text) {
  const face = el('div', 'block-face block-text', text)
  return face
}

function mediaFace(item) {
  const face = el('div', 'block-face')
  if (item.kind === 'image') {
    const img = el('img')
    img.src = item.src
    img.alt = item.caption || ''
    img.loading = 'lazy'
    face.append(img)
  } else {
    const video = el('video')
    video.src = item.src
    video.poster = item.poster || ''
    video.controls = true
    video.muted = true
    video.loop = true
    video.playsInline = true
    video.preload = 'none'
    face.append(video)
  }
  return face
}

document.getElementById('quotes').append(
  ...quotes.map((q) => block(textFace(`“${q.text}”`), q.author)),
)

const writingList = document.getElementById('writing')
if (writing.length === 0) {
  writingList.append(block(textFace('Coming soon.')))
} else {
  for (const piece of writing) {
    const face = textFace('')
    face.append(el('p', null, piece.title))
    writingList.append(block(face, piece.date))
  }
}

document.getElementById('videos').append(...videos.map((v) => block(mediaFace(v), v.caption)))
