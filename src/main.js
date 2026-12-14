import './style.css'

// Easter egg: the star starts MS Paint red; the little caret repaints it, and it remembers.
const star = document.querySelector('.shape-star')
const picker = document.getElementById('star-color')
const KEY = 'star-color'

const saved = localStorage.getItem(KEY)
if (saved) {
  star.style.color = saved
  picker.value = saved
}

picker.addEventListener('input', () => {
  star.style.color = picker.value
  localStorage.setItem(KEY, picker.value)
})
