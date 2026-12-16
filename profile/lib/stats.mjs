const MAX_LANGUAGES = 5

const asDate = date => new Date(`${date}T00:00:00Z`)
const dayAndMonth = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
const fullDate = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'UTC' })
export const monthName = new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' })

export function dateRange(days) {
  if (!days.length) return 'No active days'
  const [first, last] = [days[0].date, days.at(-1).date]
  if (first === last) return fullDate.format(asDate(first))
  const start = first.slice(0, 4) === last.slice(0, 4) ? dayAndMonth : fullDate
  return `${start.format(asDate(first))} to ${fullDate.format(asDate(last))}`
}

export function findStreaks(days) {
  let run = []
  let longest = []
  for (const day of days) {
    run = day.count ? [...run, day] : []
    if (run.length > longest.length) longest = run
  }
  // Today still counts as open: a streak up to yesterday is not broken yet.
  if (!days.at(-1).count) {
    const lastGap = days.slice(0, -1).findLastIndex(day => !day.count)
    run = days.slice(lastGap + 1, -1)
  }
  return { current: run, longest }
}

// Whole percentages that always add up to 100, largest remainders first.
export function languageShares(languages) {
  const top = languages.slice(0, MAX_LANGUAGES)
  const rest = languages.slice(MAX_LANGUAGES).reduce((total, { size }) => total + size, 0)
  if (rest) top.push({ name: 'Other', size: rest })

  const total = top.reduce((sum, { size }) => sum + size, 0)
  const shares = top.map(({ name, size }) => ({ name, exact: (size / total) * 100 }))
    .map(share => ({ ...share, percent: Math.floor(share.exact) }))
  const missing = 100 - shares.reduce((sum, { percent }) => sum + percent, 0)
  const byRemainder = shares.toSorted((a, b) => (b.exact - b.percent) - (a.exact - a.percent))
  for (const share of byRemainder.slice(0, missing)) share.percent++
  return shares.filter(({ percent }) => percent)
}
