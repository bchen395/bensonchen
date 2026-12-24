import './style.css'
import { screens } from './work-data.js'

const grid = document.getElementById('screens')

for (const screen of screens) {
  const figure = document.createElement('figure')

  const img = document.createElement('img')
  img.src = screen.src
  img.alt = `Catch Up Column: ${screen.caption}`

  const caption = document.createElement('figcaption')
  caption.className = 'caption'
  caption.textContent = screen.caption

  figure.append(img, caption)
  grid.append(figure)
}
