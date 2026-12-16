import sharp from 'sharp'

const GRID = 40
const SAMPLES = 4
const SIDE = GRID * SAMPLES
const TONES = 7

const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])

const brightness = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b

const median = values => values.toSorted((a, b) => a - b)[Math.floor(values.length / 2)]

async function readCrop(file, crop) {
  const { width, height } = await sharp(file).metadata()
  const side = Math.round(crop.size * Math.min(width, height))
  const { data } = await sharp(file)
    .extract({
      left: Math.min(Math.round(crop.x * width), width - side),
      top: Math.min(Math.round(crop.y * height), height - side),
      width: side,
      height: side
    })
    .resize(SIDE, SIDE)
    .removeAlpha()
    .toColourspace('srgb')
    .raw()
    .toBuffer({ resolveWithObject: true })
  return Array.from({ length: SIDE * SIDE }, (_, i) => [data[i * 3], data[i * 3 + 1], data[i * 3 + 2]])
}

// A wall is rarely lit evenly, so a pixel brighter than the wall is compared by hue alone.
function looksLikeWall(pixel, wall, tolerance) {
  const scale = Math.min(1, brightness(wall) / brightness(pixel))
  return distance(pixel.map(channel => channel * scale), wall) < tolerance
}

// Floods in from the top and the upper sides only, because shoulders usually touch the lower edges.
function findBackground(pixels, tolerance) {
  const seeds = []
  for (let i = 0; i < SIDE; i++) {
    seeds.push(i)
    if (i < SIDE * 0.6) seeds.push(i * SIDE, i * SIDE + SIDE - 1)
  }
  const wall = [0, 1, 2].map(channel => median(seeds.map(i => pixels[i][channel])))
  const background = new Uint8Array(SIDE * SIDE)
  const queue = seeds.filter(i => looksLikeWall(pixels[i], wall, tolerance))
  for (const i of queue) background[i] = 1

  while (queue.length) {
    const i = queue.pop()
    const x = i % SIDE
    const neighbours = [i - SIDE, i + SIDE]
    if (x > 0) neighbours.push(i - 1)
    if (x < SIDE - 1) neighbours.push(i + 1)
    for (const next of neighbours) {
      if (next < 0 || next >= pixels.length || background[next]) continue
      if (!looksLikeWall(pixels[next], wall, tolerance)) continue
      background[next] = 1
      queue.push(next)
    }
  }
  return background
}

// Half plain contrast stretch, half histogram rank, so a dark or flat photo still uses every tone.
function toTones(cells) {
  const sorted = cells.filter(light => light !== null).sort((a, b) => a - b)
  const low = sorted[Math.floor(sorted.length * 0.02)]
  const high = sorted[Math.floor(sorted.length * 0.98)]
  return cells.map(light => {
    if (light === null) return null
    const stretched = Math.min(1, Math.max(0, (light - low) / (high - low)))
    const rank = sorted.findIndex(value => value >= light) / sorted.length
    return Math.min(TONES - 1, Math.floor(((stretched + rank) / 2) * TONES))
  })
}

// Returns 1600 entries, row by row: null for background, otherwise 0 (darkest) to 6 (lightest).
export async function readFace(file, { crop, tolerance }) {
  const pixels = await readCrop(file, crop)
  const background = findBackground(pixels, tolerance)
  const cells = []
  for (let row = 0; row < GRID; row++) {
    for (let col = 0; col < GRID; col++) {
      const lights = []
      for (let dy = 0; dy < SAMPLES; dy++) {
        for (let dx = 0; dx < SAMPLES; dx++) {
          const i = (row * SAMPLES + dy) * SIDE + col * SAMPLES + dx
          if (background[i]) continue
          lights.push(brightness(pixels[i]))
        }
      }
      const isFace = lights.length * 2 >= SAMPLES * SAMPLES
      cells.push(isFace ? lights.reduce((sum, light) => sum + light, 0) / lights.length : null)
    }
  }
  return toTones(cells)
}
