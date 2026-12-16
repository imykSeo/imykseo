import { seededRandom } from './random.mjs'

const DAY = 24 * 60 * 60 * 1000

function sampleDays() {
  const random = seededRandom('sample calendar')
  const firstSunday = Date.UTC(2025, 0, 5)
  return Array.from({ length: 53 * 7 - 3 }, (_, i) => {
    const inStreak = i > 200 && i < 224
    const count = inStreak || random() < 0.5 ? 1 + Math.floor(random() * 11) : 0
    return {
      date: new Date(firstSunday + i * DAY).toISOString().slice(0, 10),
      count,
      level: Math.ceil(count / 3)
    }
  })
}

// Same shape as data/github.json. Cards drawn from it carry a "Sample data" label.
export function sampleData() {
  const days = sampleDays()
  return {
    isSample: true,
    totals: { commits: 480, pullRequests: 36, issues: 14, stars: 52, repositories: 12, followers: 20 },
    calendar: { total: days.reduce((total, { count }) => total + count, 0), days },
    languages: [
      { name: 'Kotlin', size: 46 },
      { name: 'Python', size: 24 },
      { name: 'Java', size: 18 },
      { name: 'Rust', size: 12 }
    ]
  }
}
