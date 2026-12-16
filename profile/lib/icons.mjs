import * as simpleIcons from 'simple-icons'

const bySlug = new Map(Object.values(simpleIcons).map(icon => [icon.slug, icon]))

// Line icons for logos that simple-icons does not carry, on the same 24x24 grid.
const lineIcons = {
  paper: 'M21.5 2.5 2.5 10l7 3.5 3.5 8zM21.5 2.5l-12 11',
  vscode: 'M17 2.5 7.5 11 3.5 8 2 9.2 5.2 12 2 14.8 3.5 16l4-3 9.5 8.5 5-2.3V4.8zM17 7.5v9L11 12z',
  linkedin: 'M4.5 2.5h15a2 2 0 0 1 2 2v15a2 2 0 0 1-2 2h-15a2 2 0 0 1-2-2v-15a2 2 0 0 1 2-2zM7 10v7.5M7 6.5v.1M11 17.5V10M11 13.5c0-4.5 6-4.5 6 0v4',
  email: 'M3.5 4.5h17a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-17a1 1 0 0 1-1-1v-13a1 1 0 0 1 1-1zM2.5 6.5 12 13.5l9.5-7',
  globe: 'M12 2.5a9.5 9.5 0 1 0 0 19a9.5 9.5 0 1 0 0-19zM2.5 12h19M12 2.5c5.5 5.5 5.5 13.5 0 19M12 2.5c-5.5 5.5-5.5 13.5 0 19'
}

export function drawIcon(name, x, y, size, colour) {
  const place = `transform="translate(${x} ${y}) scale(${size / 24})"`
  if (lineIcons[name]) {
    return `<path ${place} d="${lineIcons[name]}" fill="none" stroke="${colour}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>`
  }
  const icon = bySlug.get(name)
  if (!icon) throw new Error(`No icon called "${name}". Use a slug from simpleicons.org or one of: ${Object.keys(lineIcons).join(', ')}`)
  return `<path ${place} d="${icon.path}" fill="${colour}"/>`
}
