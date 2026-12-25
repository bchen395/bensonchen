import './style.css'

// The star gets a new color on every visit: any hue, always bright enough to read as paint.
const star = document.querySelector('.shape-star')
const hue = Math.floor(Math.random() * 360)
star.style.color = `hsl(${hue} 85% 52%)`

// The twinkle in the bio lists the people who shaped how I think about technology.
// A mouse opens it by hovering; a tap, click or Enter keeps it open until the next one.
const influences = document.querySelector('.influences')
const twinkle = influences.querySelector('.twinkle')
const people = influences.querySelector('.people')
const floats = matchMedia('(min-width: 701px)') // on phones the list drops down in the page instead
let pinned = false
let closing

function show(open) {
  clearTimeout(closing)
  people.hidden = !open
  twinkle.setAttribute('aria-expanded', String(open))
  if (!open) return
  // line the floating list up with the twinkle, without running past the text column
  const left = twinkle.getBoundingClientRect().left - influences.getBoundingClientRect().left
  people.style.setProperty('--left', `${Math.min(left, influences.clientWidth - people.offsetWidth)}px`)
}

function unpin() {
  pinned = false
  show(false)
}

for (const el of [twinkle, people]) {
  el.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && show(true))
  // a short wait, so the mouse can travel from the twinkle to the list
  el.addEventListener('pointerleave', (e) => {
    if (e.pointerType === 'mouse' && !pinned) closing = setTimeout(show, 200, false)
  })
}
twinkle.addEventListener('click', () => {
  pinned = !pinned
  show(pinned)
})
document.addEventListener('keydown', (e) => e.key === 'Escape' && unpin())
document.addEventListener('click', (e) => {
  if (pinned && floats.matches && !influences.contains(e.target)) unpin()
})
