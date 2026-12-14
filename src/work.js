import './style.css'
import { process } from './work-data.js'

const strip = document.getElementById('process')

for (const step of process) {
  const frame = document.createElement('figure')
  frame.className = 'frame'

  let face
  if (step.src) {
    face = document.createElement('img')
    face.src = step.src
    face.alt = `Catch Up Column, ${step.stage}`
    face.loading = 'lazy'
  } else {
    face = document.createElement('div')
    face.className = 'frame-empty caption'
    face.textContent = 'Screenshot'
  }
  face.classList.add('frame-img')

  const label = document.createElement('figcaption')
  label.className = 'caps'
  label.textContent = step.stage

  frame.append(face, label)
  strip.append(frame)
}
