export interface Ledge {
  left: number
  right: number
  y: number
}

const LEDGES = 'main .row, main button, main input, main select, main h1, main article, main .needs li, .shell-in > nav, .shell-plan, .fc-month, .switchboard'

function boxOf(element: Element) {
  if (element.tagName !== 'H1') return element.getBoundingClientRect()
  const words = document.createRange()
  words.selectNodeContents(element)
  return words.getBoundingClientRect()
}

export const ledgeBoxes = () => [...document.querySelectorAll(LEDGES)].map(boxOf)
