import { createHash } from 'node:crypto'

// Seeded, so a card only changes when its content does and the daily run has nothing to commit otherwise.
export function seededRandom(seed) {
  let state = createHash('sha1').update(seed).digest().readUInt32LE(0)
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state)
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 2 ** 32
  }
}
