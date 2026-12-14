import './style.css'

// The star gets a new color on every visit: any hue, always bright enough to read as paint.
const star = document.querySelector('.shape-star')
const hue = Math.floor(Math.random() * 360)
star.style.color = `hsl(${hue} 85% 52%)`
