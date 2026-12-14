import './style.css'
import { personal } from './personal-data.js'

const root = document.getElementById('personal')

const el = (tag, className, text) => {
  const node = document.createElement(tag)
  if (className) node.className = className
  if (text) node.textContent = text
  return node
}

function render(item) {
  const box = el('figure', 'personal-item')

  if (item.kind === 'image') {
    const img = el('img')
    img.src = item.src
    img.alt = item.caption || ''
    img.loading = 'lazy'
    box.append(img)
  } else if (item.kind === 'video') {
    const video = el('video')
    video.src = item.src
    video.poster = item.poster || ''
    video.controls = true
    video.muted = true
    video.loop = true
    video.playsInline = true
    video.preload = 'none'
    box.append(video)
  } else if (item.kind === 'writing') {
    box.append(el('h2', 'section-title', item.title))
    for (const para of item.text) box.append(el('p', null, para))
  }

  const cap = [item.caption, item.date].filter(Boolean).join(' · ')
  if (cap) box.append(el('figcaption', 'caption', cap))
  return box
}

root.append(...personal.map(render))
