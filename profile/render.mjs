import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { escapeXml } from './lib/card.mjs'
import * as cards from './lib/cards.mjs'
import { readFace } from './lib/face.mjs'
import { sampleData } from './lib/sample.mjs'
import { themes } from './lib/themes.mjs'

const here = path => new URL(path, import.meta.url)
const slug = text => text.toLowerCase().replace(/[^a-z0-9]+/g, '-')

async function readGithub() {
  try {
    return JSON.parse(await readFile(here('data/github.json'), 'utf8'))
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
    console.log('No fetched data yet, so the numbers are sample data.')
    return sampleData()
  }
}

const config = JSON.parse(await readFile(here('config.json'), 'utf8'))
const github = await readGithub()
const face = await readFace(fileURLToPath(here(config.photo.file)), config.photo)

await rm(here('cards/'), { recursive: true, force: true })
await mkdir(here('cards/'))

// Draws a card in both themes and returns the README markup that switches between them.
async function draw(name, build, width, details = {}) {
  let alt
  for (const [mode, theme] of Object.entries(themes)) {
    const card = build({ config, github, face, theme, ...details })
    alt = escapeXml(card.title)
    await writeFile(here(`cards/${name}.${mode}.svg`), await card.render())
  }
  return [
    '<picture>',
    `<source media="(prefers-color-scheme: dark)" srcset="./profile/cards/${name}.dark.svg">`,
    `<img src="./profile/cards/${name}.light.svg" width="${width}" alt="${alt}">`,
    '</picture>'
  ].join('')
}

async function drawLinked(name, build, width, url, details) {
  return `<a href="${escapeXml(url)}">${await draw(name, build, width, details)}</a>`
}

const projects = []
for (const project of config.projects) {
  projects.push(await drawLinked(`project-${slug(project.name)}`, cards.project, '49%', project.url, { project }))
}
const links = []
for (const link of config.links.filter(({ url }) => url)) {
  links.push(await drawLinked(`link-${slug(link.label)}`, cards.link, '23%', link.url, { link }))
}

const rows = [
  [await draw('header', cards.header, '100%')],
  [await draw('about', cards.about, '100%')],
  [await draw('stack', cards.stack, '100%')],
  [await draw('stats', cards.stats, '49%'), await draw('languages', cards.languages, '49%')],
  [await draw('streak', cards.streak, '100%')],
  [await draw('projects', cards.projectsHeading, '100%')],
  projects,
  links,
  [await draw('footer', cards.footer, '100%')]
]
await writeFile(here('../README.md'), rows.map(row => `<p align="center">\n${row.join('\n')}\n</p>\n`).join('\n'))
console.log('Drew the cards and wrote README.md.')
