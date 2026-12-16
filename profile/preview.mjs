import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'

const PORT = 4173
const root = new URL('../', import.meta.url)

// GitHub picks the theme from the browser. Here both are pinned so they can be compared.
const pinTheme = (readme, mode) => readme
  .replace(/<source[^>]*>/g, '')
  .replaceAll('.light.svg', `.${mode}.svg`)

const page = readme => `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>Profile preview</title>
<style>
  body { margin: 0; font: 16px/1.5 system-ui, sans-serif; display: flex; flex-wrap: wrap }
  section { flex: 1 1 894px; box-sizing: border-box; padding: 24px; min-width: 0 }
  article { max-width: 846px; margin: auto }
  p { margin: 0 0 16px }
  img { max-width: 100%; box-sizing: content-box }
  .dark { background: #0d1117 }
  .light { background: #fff }
</style>
<section class="dark" id="dark"><article>${pinTheme(readme, 'dark')}</article></section>
<section class="light" id="light"><article>${pinTheme(readme, 'light')}</article></section>
</html>`

createServer(async (request, response) => {
  const { pathname } = new URL(request.url, 'http://localhost')
  if (pathname === '/') {
    response.setHeader('content-type', 'text/html; charset=utf-8')
    response.end(page(await readFile(new URL('README.md', root), 'utf8')))
    return
  }
  const card = pathname.match(/^\/profile\/cards\/([a-z0-9.-]+\.svg)$/)
  if (!card || !existsSync(new URL(`profile/cards/${card[1]}`, root))) {
    response.writeHead(404).end()
    return
  }
  response.setHeader('content-type', 'image/svg+xml')
  response.setHeader('cache-control', 'no-store')
  const svg = await readFile(new URL(`profile/cards/${card[1]}`, root), 'utf8')
  // Plays the animation even where the system asks for reduced motion. On GitHub those visitors get still cards.
  response.end(svg.replace('(prefers-reduced-motion:no-preference)', 'all'))
}).listen(PORT, 'localhost', () => console.log(`http://localhost:${PORT}`))
