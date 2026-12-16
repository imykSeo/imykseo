import { readFile } from 'node:fs/promises'
import subsetFont from 'subset-font'

const ADVANCE = 0.6
const STEP = 0.05

const fontFile = weight => readFile(new URL(
  `../node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-${weight}-normal.woff2`, import.meta.url))
const fonts = { 400: await fontFile(400), 700: await fontFile(700) }

const escapes = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }
export const escapeXml = text => text.replace(/[&<>"]/g, character => escapes[character])

const round = number => Math.round(number * 100) / 100

export const textWidth = (text, size) => text.length * size * ADVANCE

export function wrap(text, size, width) {
  const lines = ['']
  for (const word of text.split(' ')) {
    const longer = lines.at(-1) ? `${lines.at(-1)} ${word}` : word
    if (textWidth(longer, size) <= width) lines[lines.length - 1] = longer
    else lines.push(word)
  }
  return lines
}

export function fit(text, size, width) {
  const room = Math.floor(width / (size * ADVANCE))
  if (text.length <= room) return text
  console.warn(`Shortened to fit the card: ${text}`)
  return `${text.slice(0, room - 3).trimEnd()}...`
}

const SHOWN = 'opacity:1;transform:none'

// Frames in seconds: how a piece enters, how it rests, and how it leaves once the card clears.
// Pieces rest the way they look without animation.
const motions = {
  pop: {
    enter: { 0: 'opacity:0;transform:scale(.2)', 0.28: 'opacity:1;transform:scale(1.16)' },
    settle: 0.4,
    rest: SHOWN,
    leave: { 0.35: 'opacity:0;transform:scale(.2)' }
  },
  fade: {
    enter: { 0: 'opacity:0;transform:translateX(-10px)' },
    settle: 0.4,
    rest: SHOWN,
    leave: { 0.35: 'opacity:0;transform:none' }
  },
  drop: {
    enter: { 0: 'opacity:0;transform:translateY(-70px)', 0.3: 'opacity:1;transform:translateY(3px)' },
    settle: 0.42,
    rest: SHOWN,
    leave: { 0.35: 'opacity:0;transform:none' }
  },
  front: {
    enter: { 0: 'transform:scaleX(0)', 0.25: 'transform:scaleX(0)' },
    settle: 0.5,
    rest: 'transform:none',
    leave: { 0.2: 'transform:scaleX(0)' }
  },
  back: {
    enter: { 0: 'transform:none' },
    settle: 0.25,
    rest: 'transform:scaleX(0)',
    leave: { 0.2: 'transform:scaleX(0)', 0.4: 'transform:none' }
  }
}

export class Card {
  #parts = []
  #styles = []
  #kinds = new Set()
  #delays = new Set()
  #letters = { 400: new Set(), 700: new Set() }

  constructor({ width, height, theme, title, period = 12, gap = 2 }) {
    Object.assign(this, { width, height, theme, title, period })
    this.clearAt = period - gap
  }

  add(markup) {
    this.#parts.push(markup)
  }

  // For the few pieces that move in their own way. Only applied when motion is welcome.
  style(css) {
    this.#styles.push(css)
  }

  percent(seconds) {
    return `${round((seconds / this.period) * 100)}%`
  }

  enter(kind, delay) {
    const step = Math.round(delay / STEP)
    this.#kinds.add(kind)
    this.#delays.add(step)
    return ` class="a ${kind} d${step}"`
  }

  square(x, y, size, fill, motion = '') {
    const corner = round(size * 0.22)
    this.add(`<rect${motion} x="${round(x)}" y="${round(y)}" width="${round(size)}" height="${round(size)}" rx="${corner}" fill="${fill}"/>`)
  }

  text(x, y, text, { size, weight = 400, fill = this.theme.text, anchor = 'start', motion = '' }) {
    for (const letter of text) this.#letters[weight].add(letter)
    this.add(`<text${motion} x="${round(x)}" y="${round(y)}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}">${escapeXml(text)}</text>`)
  }

  heading(text) {
    this.text(32, 50, text, { size: 24, weight: 700 })
  }

  sampleLabel(right = this.width - 32) {
    this.text(right, 49, 'Sample data', { size: 17, fill: this.theme.muted, anchor: 'end' })
  }

  #keyframes(kind) {
    const { enter, settle, rest, leave } = motions[kind]
    const frames = [
      ...Object.entries(enter).map(([seconds, look]) => `${this.percent(seconds)}{${look}}`),
      `${this.percent(settle)},${this.percent(this.clearAt)}{${rest}}`,
      ...Object.entries(leave).map(([seconds, look]) => `${this.percent(this.clearAt + Number(seconds))}{${look}}`),
      `100%{${Object.values(leave).at(-1)}}`
    ]
    return `@keyframes ${kind}{${frames.join('')}}.${kind}{animation-name:${kind}}`
  }

  async #fontFaces() {
    const used = Object.entries(this.#letters).filter(([, letters]) => letters.size)
    const faces = await Promise.all(used.map(async ([weight, letters]) => {
      const font = await subsetFont(fonts[weight], [...letters].sort().join(''), { targetFormat: 'woff2', keepFeatures: [] })
      return `@font-face{font-family:JetBrains Mono;font-weight:${weight};src:url(data:font/woff2;base64,${font.toString('base64')}) format("woff2")}`
    }))
    return faces.join('')
  }

  async render() {
    const { width, height, theme, title, period } = this
    const motion = [
      `.a{animation-duration:${period}s;animation-iteration-count:infinite;animation-fill-mode:backwards;transform-box:fill-box;transform-origin:center}`,
      ...[...this.#kinds].map(kind => this.#keyframes(kind)),
      ...[...this.#delays].sort((a, b) => a - b).map(step => `.d${step}{animation-delay:${round(step * STEP)}s}`),
      ...this.#styles
    ]
    return [
      `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img">`,
      `<title>${escapeXml(title)}</title>`,
      `<style>${await this.#fontFaces()}text{font-family:"JetBrains Mono",monospace}.back{transform:scaleX(0)}.sweep{opacity:0}`,
      `@media (prefers-reduced-motion:no-preference){${motion.join('')}}</style>`,
      `<rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="16" fill="${theme.card}" stroke="${theme.border}" stroke-width="2"/>`,
      ...this.#parts,
      '</svg>\n'
    ].join('\n')
  }
}
