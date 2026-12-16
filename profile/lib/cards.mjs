import { createHash } from 'node:crypto'
import { Card, fit, textWidth, wrap } from './card.mjs'
import { drawIcon } from './icons.mjs'
import { spell } from './pixels.mjs'
import { seededRandom } from './random.mjs'
import { dateRange, findStreaks, languageShares, monthName } from './stats.mjs'

const FULL = 1280
const HALF = 630

const pick = (random, options) => options[Math.floor(random() * options.length)]

const sha1 = text => createHash('sha1').update(text).digest('hex')

function drawFace(card, face, random) {
  const pitch = 9
  face.forEach((tone, i) => {
    const [col, row] = [i % 40, Math.floor(i / 40)]
    const [x, y] = [30 + col * pitch, 30 + row * pitch]
    card.square(x, y, 7.5, card.theme.levels[0])
    if (tone === null) return
    const delay = ((col + row) / 78) * 1.4 + random() * 0.3
    card.square(x, y, 7.5, card.theme.face[tone], card.enter('pop', delay))
  })
}

function drawName(card, name, random) {
  const { levels, gold } = card.theme
  const [left, top, width, height] = [430, 30, 820, 262]
  const letters = spell(name)
  const nameCols = name.length * 6 - 1
  const cols = Math.max(nameCols + 4, 33)
  const pitch = width / cols
  const size = pitch * 0.84
  const rows = Math.floor((height + pitch - size) / pitch)
  const [startCol, startRow] = [Math.floor((cols - nameCols) / 2), Math.floor((rows - 7) / 2)]
  const at = (col, row) => [left + col * pitch, top + row * pitch]

  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) card.square(...at(col, row), size, levels[0])
  }

  card.add('<g class="graph" opacity=".22">')
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const level = pick(random, [0, 0, 1, 1, 2, 3])
      const delay = (col / cols) * 0.7 + random() * 0.5
      if (level) card.square(...at(col, row), size, levels[level], card.enter('pop', delay))
    }
  }
  card.add('</g>')
  card.style(`@keyframes graph{0%,${card.percent(1.5)}{opacity:1}${card.percent(3.2)},100%{opacity:.22}}.graph{animation:graph ${card.period}s infinite}`)

  const squares = letters.map(({ col, row }) => ({ col, x: at(startCol + col, 0)[0], y: at(0, startRow + row)[1] }))
  for (const { col, x, y } of squares) {
    card.square(x, y, size, gold, card.enter('pop', 1.5 + (col / nameCols) * 1.5))
  }

  const clips = squares.map(({ x, y }) => `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${size.toFixed(1)}" height="${size.toFixed(1)}" rx="${(size * 0.22).toFixed(1)}"/>`)
  card.add(`<clipPath id="name">${clips.join('')}</clipPath>`)
  card.add('<linearGradient id="light"><stop stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".75"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>')
  card.add(`<g clip-path="url(#name)"><rect class="sweep" x="${left - 220}" y="${top}" width="220" height="${height}" fill="url(#light)"/></g>`)
  const travel = `transform:translateX(${width + 220}px)`
  card.style(`@keyframes sweep{0%,${card.percent(3.6)}{opacity:1;transform:none}${card.percent(5.4)}{opacity:1;${travel}}${card.percent(5.5)},${card.percent(7.6)}{opacity:0;transform:none}${card.percent(7.7)}{opacity:1;transform:none}${card.percent(9.5)}{opacity:1;${travel}}${card.percent(9.6)},100%{opacity:0;${travel}}}.sweep{animation:sweep ${card.period}s linear infinite}`)
}

export function header({ config, face, theme }) {
  const { name, role, location } = config
  const card = new Card({ width: FULL, height: 420, theme, title: `${name}. ${role}. ${location}`, period: 14 })
  const random = seededRandom(name)
  drawFace(card, face, random)
  drawName(card, name, random)
  card.text(430, 342, fit(role, 27, 820), { size: 27, weight: 700, motion: card.enter('fade', 2.4) })
  card.text(430, 382, location, { size: 23, fill: theme.goldText, motion: card.enter('fade', 2.6) })
  return card
}

export function about({ config, theme }) {
  const { about: commits } = config
  const [pitch, first, node] = [58, 108, 18]
  const card = new Card({
    width: FULL,
    height: first + (commits.length - 1) * pitch + 46,
    theme,
    title: commits.map(({ message, date }) => `${message} (${date})`).join('. ')
  })
  card.heading('git log --graph')

  commits.forEach(({ message, date }, i) => {
    const y = first + i * pitch
    const delay = i * 0.5
    const baseline = y + 8
    card.square(36, y - node / 2, node, i ? theme.levels[3] : theme.gold, card.enter('pop', delay))
    if (i < commits.length - 1) {
      for (let dot = 0; dot < 4; dot++) {
        card.square(41, y + 12.5 + dot * 9, 7, theme.levels[2], card.enter('pop', delay + 0.1 + dot * 0.1))
      }
    }

    const hash = sha1(message).slice(0, 7)
    card.text(78, baseline, hash, { size: 22, fill: theme.accent, motion: card.enter('fade', delay + 0.1) })
    let x = 78 + textWidth(`${hash} `, 22) + 6
    if (i === 0) {
      const head = '(HEAD -> main)'
      card.text(x, baseline, head, { size: 22, weight: 700, fill: theme.goldText, motion: card.enter('fade', delay + 0.2) })
      x += textWidth(`${head} `, 22)
    }
    const dateStart = FULL - 32 - textWidth(date, 20)
    card.text(x, baseline, fit(message, 22, dateStart - 20 - x), { size: 22, motion: card.enter('fade', delay + 0.25) })
    card.text(FULL - 32, baseline, date, { size: 20, fill: theme.muted, anchor: 'end', motion: card.enter('fade', delay + 0.35) })
  })
  return card
}

export function stack({ config, theme }) {
  const tools = config.stack
  const [tile, gap, top] = [138, 16, 76]
  const rows = Math.ceil(tools.length / 8)
  const card = new Card({
    width: FULL,
    height: top + rows * (tile + gap) - gap + 32,
    theme,
    title: `Stack: ${tools.map(({ name }) => name).join(', ')}`
  })
  card.heading('Stack')

  tools.forEach(({ name, icon }, i) => {
    const [col, row] = [i % 8, Math.floor(i / 8)]
    const [x, y] = [32 + col * (tile + gap), top + row * (tile + gap)]
    const delay = i * 0.1
    const shape = `x="${x}" y="${y}" width="${tile}" height="${tile}" rx="14"`
    card.add(`<rect${card.enter('back', delay)} ${shape} fill="${theme.levels[1]}"/>`)
    card.add(`<g${card.enter('front', delay)}><rect ${shape} fill="${theme.levels[0]}"/>`)
    card.add(drawIcon(icon, x + (tile - 50) / 2, y + 28, 50, theme.text))
    card.text(x + tile / 2, y + 112, fit(name, 19, tile - 8), { size: 19, anchor: 'middle' })
    card.add('</g>')
  })
  return card
}

export function stats({ github, theme }) {
  const { totals } = github
  const towers = [
    ['Commits', totals.commits],
    ['PRs', totals.pullRequests],
    ['Issues', totals.issues],
    ['Stars', totals.stars],
    ['Repos', totals.repositories]
  ]
  const card = new Card({
    width: HALF,
    height: 420,
    theme,
    title: `Stats: ${towers.map(([label, value]) => `${value} ${label}`).join(', ')}`
  })
  card.heading('Stats')
  if (github.isSample) card.sampleLabel()

  const [rows, pitch, base, spacing] = [12, 21, 362, (HALF - 64) / towers.length]
  // Towers reach full height at 100 or the largest number, whichever is higher, so one commit is not a skyscraper.
  const tallest = Math.log1p(Math.max(100, ...towers.map(([, value]) => value)))
  const random = seededRandom('towers')

  towers.forEach(([label, value], i) => {
    const centre = 32 + spacing * (i + 0.5)
    const left = centre - (3 * pitch - 3) / 2
    const height = Math.ceil((Math.log1p(value) / tallest) * rows)
    for (let row = 0; row < height; row++) {
      for (let col = 0; col < 3; col++) {
        const red = theme.levels[pick(random, [2, 3, 3, 3, 4])]
        const fill = row === height - 1 ? theme.gold : red
        const delay = i * 0.12 + row * 0.11 + col * 0.05
        card.square(left + col * pitch, base - (row + 1) * pitch, 18, fill, card.enter('drop', delay))
      }
    }
    if (!height) {
      for (let col = 0; col < 3; col++) card.square(left + col * pitch, base - pitch, 18, theme.levels[0])
    }
    card.text(centre, base - Math.max(height, 1) * pitch - 12, value.toLocaleString('en-US'), {
      size: 24, weight: 700, anchor: 'middle', motion: card.enter('pop', i * 0.12 + height * 0.11 + 0.2)
    })
    card.text(centre, base + 28, label, { size: 19, fill: theme.muted, anchor: 'middle' })
  })
  return card
}

export function languages({ github, theme }) {
  const shares = languageShares(github.languages)
  const card = new Card({
    width: HALF,
    height: 420,
    theme,
    title: `Languages: ${shares.map(({ name, percent }) => `${name} ${percent}%`).join(', ')}`
  })
  card.heading('Languages')
  if (github.isSample) card.sampleLabel()

  const pitch = 31
  const owners = shares.flatMap(({ percent }, i) => Array(percent).fill(i))
  owners.forEach((owner, i) => {
    const [x, y] = [32 + (i % 10) * pitch, 78 + Math.floor(i / 10) * pitch]
    card.square(x, y, 27, theme.levels[0])
    card.square(x, y, 27, theme.languages[owner], card.enter('pop', i * 0.02))
  })

  shares.forEach(({ name, percent }, i) => {
    const y = 78 + i * 46
    const delay = owners.indexOf(i) * 0.02
    card.square(374, y, 20, theme.languages[i], card.enter('pop', delay))
    card.text(406, y + 17, fit(name, 20, 140), { size: 20, motion: card.enter('fade', delay) })
    card.text(HALF - 32, y + 17, `${percent}%`, { size: 20, weight: 700, fill: theme.goldText, anchor: 'end', motion: card.enter('fade', delay) })
  })
  return card
}

export function streak({ github, theme }) {
  const { total, days } = github.calendar
  const { current, longest } = findStreaks(days)
  const inDays = streakDays => `${streakDays.length} ${streakDays.length === 1 ? 'day' : 'days'}`
  const card = new Card({
    width: FULL,
    height: 316,
    theme,
    title: `${total} contributions in the last year. Current streak ${inDays(current)}. Longest streak ${inDays(longest)}, ${dateRange(longest)}`,
    period: 13
  })
  card.heading('Contributions')
  if (github.isSample) card.sampleLabel(930)

  const [left, top, pitch, size] = [32, 112, 17, 14]
  const firstWeekday = new Date(`${days[0].date}T00:00:00Z`).getUTCDay()
  const cells = new Map(days.map((day, i) => {
    const slot = firstWeekday + i
    const col = Math.floor(slot / 7)
    return [day.date, { ...day, col, x: left + col * pitch, y: top + (slot % 7) * pitch }]
  }))

  let labelEnd = 0
  for (const { date, x } of cells.values()) {
    if (Number(date.slice(8)) > 7 || x < labelEnd || x > 890) continue
    card.text(x, top - 12, monthName.format(new Date(date)), { size: 16, fill: theme.muted })
    labelEnd = x + 50
  }

  for (const { x, y } of cells.values()) card.square(x, y, size, theme.levels[0])
  for (const { level, col, x, y } of cells.values()) {
    if (level) card.square(x, y, size, theme.levels[level], card.enter('pop', (col / 53) * 1.6))
  }

  const pace = Math.min(0.2, 2.4 / longest.length)
  longest.forEach(({ date }, i) => {
    const { x, y } = cells.get(date)
    const motion = card.enter('pop', 2.2 + i * pace)
    card.add(`<rect${motion} x="${x - 1}" y="${y - 1}" width="16" height="16" rx="4" fill="${theme.gold}" stroke="${theme.text}" stroke-width="2"/>`)
  })

  card.text(left, 272, 'Less', { size: 16, fill: theme.muted })
  theme.levels.forEach((fill, level) => card.square(80 + level * pitch, 259, size, fill))
  card.text(174, 272, 'More', { size: 16, fill: theme.muted })
  card.square(250, 258, 16, theme.gold)
  card.add(`<rect x="250" y="258" width="16" height="16" rx="4" fill="none" stroke="${theme.text}" stroke-width="2"/>`)
  card.text(276, 272, 'Longest streak', { size: 16, fill: theme.muted })

  card.add(`<path d="M950 32v252" stroke="${theme.border}" stroke-width="2"/>`)
  const facts = [
    [total.toLocaleString('en-US'), 'Total contributions', dateRange(days)],
    [inDays(current), 'Current streak', dateRange(current)],
    [inDays(longest), 'Longest streak', dateRange(longest)]
  ]
  facts.forEach(([value, label, dates], i) => {
    const y = 60 + i * 90
    const delay = 0.4 + i * 0.5
    card.text(972, y, value, { size: 32, weight: 700, fill: i ? theme.goldText : theme.text, motion: card.enter('fade', delay) })
    card.text(972, y + 25, label, { size: 18, motion: card.enter('fade', delay + 0.1) })
    card.text(972, y + 47, dates, { size: 16, fill: theme.muted, motion: card.enter('fade', delay + 0.2) })
  })
  return card
}

export function projectsHeading({ theme }) {
  const card = new Card({ width: FULL, height: 84, theme, title: 'Projects' })
  card.heading('Projects')
  const random = seededRandom('projects')
  for (let col = 0; col < 58; col++) {
    for (let row = 0; row < 2; row++) {
      const [x, y] = [206 + col * 18, 25 + row * 18]
      const level = pick(random, [0, 1, 1, 2, 3, 4])
      card.square(x, y, 15, theme.levels[0])
      if (level) card.square(x, y, 15, level === 4 ? theme.gold : theme.levels[level], card.enter('pop', col * 0.025 + row * 0.05))
    }
  }
  return card
}

// A 5x5 mirrored emblem made from the repo name, like GitHub's default avatars.
function drawEmblem(card, name, left, top) {
  const colours = [...card.theme.levels.slice(0, 4), card.theme.gold]
  const bytes = createHash('sha1').update(name).digest()
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 5; col++) {
      const value = bytes[row * 3 + Math.min(col, 4 - col)]
      const [x, y] = [left + col * 14, top + row * 14]
      card.square(x, y, 12, card.theme.levels[0])
      if (value % 5 > 1) card.square(x, y, 12, colours[value % 5], card.enter('pop', 0.2 + (row + col) * 0.1))
    }
  }
}

export function project({ project: repo, github, theme }) {
  const { name, description, language, tags } = repo
  const card = new Card({ width: HALF, height: 256, theme, title: `${name}: ${description}` })
  drawEmblem(card, name, HALF - 32 - 68, 22)
  card.text(32, 62, fit(name, 28, 450), { size: 28, weight: 700, motion: card.enter('fade', 0.1) })
  wrap(description, 20, HALF - 64).slice(0, 3).forEach((line, i) => {
    card.text(32, 120 + i * 26, line, { size: 20, fill: theme.muted, motion: card.enter('fade', 0.4 + i * 0.15) })
  })

  const rank = languageShares(github.languages).findIndex(share => share.name === language)
  card.square(32, 209, 16, theme.languages[rank] ?? theme.accent, card.enter('pop', 0.9))
  card.text(58, 224, language, { size: 19, motion: card.enter('fade', 0.9) })
  let x = 58 + textWidth(language, 19) + 22
  tags.forEach((tag, i) => {
    const width = textWidth(tag, 17) + 22
    card.add(`<g${card.enter('pop', 1.1 + i * 0.15)}><rect x="${x}" y="202" width="${width}" height="31" rx="7" fill="${theme.levels[0]}"/>`)
    card.text(x + 11, 223, tag, { size: 17 })
    card.add('</g>')
    x += width + 10
  })
  return card
}

const ARROW = ['.####', '...##', '..#.#', '.#..#', '#....']

export function link({ link: { label, icon }, theme }) {
  const card = new Card({ width: 296, height: 88, theme, title: label })
  card.add(`<g${card.enter('pop', 0)}><rect x="18" y="18" width="52" height="52" rx="11" fill="${theme.levels[0]}"/>`)
  card.add(drawIcon(icon, 30, 30, 28, theme.text))
  card.add('</g>')
  card.text(86, 52, fit(label, 22, 150), { size: 22, weight: 700, motion: card.enter('fade', 0.3) })
  ARROW.forEach((line, row) => [...line].forEach((pixel, col) => {
    if (pixel === '#') card.square(236 + col * 8, 25 + row * 8, 6.5, theme.gold, card.enter('pop', 0.5 + (4 - row + col) * 0.1))
  }))
  return card
}

export function footer({ theme }) {
  const card = new Card({ width: FULL, height: 170, theme, title: 'git push origin main: Everything up-to-date' })
  card.text(32, 52, '$ git push origin main', { size: 24, weight: 700, motion: card.enter('fade', 0) })
  const random = seededRandom('push')
  for (let i = 0; i < 60; i++) {
    const x = 32 + i * 20.3
    const level = Math.min(4, 1 + Math.floor((i / 60) * 3 + random()))
    card.square(x, 78, 17.3, theme.levels[0])
    card.square(x, 78, 17.3, i < 52 ? theme.levels[level] : theme.gold, card.enter('pop', 0.4 + i * 0.035))
  }
  card.text(32, 136, 'Everything up-to-date', { size: 22, fill: theme.muted, motion: card.enter('fade', 2.7) })
  return card
}
