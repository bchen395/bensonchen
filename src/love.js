import './style.css'
import { love } from './love-data.js'

const el = (tag, className, text) => {
  const node = document.createElement(tag)
  if (className) node.className = className
  if (text) node.textContent = text
  return node
}

function render(item) {
  const box = el('figure', 'love-item')

  if (item.kind === 'image') {
    const img = el('img')
    img.src = item.src
    img.alt = item.caption || ''
    img.loading = 'lazy'
    box.append(img)
  } else if (item.kind === 'video') {
    // Silent looping clips. Nothing downloads until a clip is near the screen,
    // and each one only plays while it's actually visible.
    const video = el('video')
    video.dataset.src = item.src
    video.poster = item.poster || ''
    video.muted = true
    video.loop = true
    video.playsInline = true
    video.preload = 'none'
    video.setAttribute('aria-label', item.caption || 'Video')
    box.append(video)
  } else if (item.kind === 'writing') {
    box.append(el('h2', 'section-title', item.title))
    for (const para of item.text) box.append(el('p', null, para))
  }

  const cap = [item.caption, item.date].filter(Boolean).join(' · ')
  if (cap) box.append(el('figcaption', 'caption', cap))
  return box
}

document.getElementById('love').append(...love.map(render))

// ---------- autoplay only what's on screen ----------

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
const clips = [...document.querySelectorAll('video[data-src]')]

if (reduceMotion) {
  // keep the still poster frames; a tap plays one with controls
  for (const v of clips) {
    v.controls = true
    v.src = v.dataset.src
  }
} else {
  // start fetching a little before a clip scrolls in
  const loader = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue
        e.target.src = e.target.dataset.src
        loader.unobserve(e.target)
      }
    },
    { rootMargin: '400px 0px' },
  )

  // play while at least a third is visible, pause otherwise
  const player = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (e.isIntersecting) e.target.play().catch(() => {})
        else e.target.pause()
      }
    },
    { threshold: 0.33 },
  )

  for (const v of clips) {
    loader.observe(v)
    player.observe(v)
  }
}
