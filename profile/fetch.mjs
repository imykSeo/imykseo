import { mkdir, readFile, writeFile } from 'node:fs/promises'

const LEVELS = ['NONE', 'FIRST_QUARTILE', 'SECOND_QUARTILE', 'THIRD_QUARTILE', 'FOURTH_QUARTILE']

const PROFILE = `
  query ($login: String!) {
    user(login: $login) {
      followers { totalCount }
      contributionsCollection {
        contributionYears
        contributionCalendar {
          totalContributions
          weeks { contributionDays { date contributionCount contributionLevel } }
        }
      }
    }
  }`

const REPOSITORIES = `
  query ($login: String!, $after: String) {
    user(login: $login) {
      repositories(first: 100, after: $after, ownerAffiliations: OWNER, privacy: PUBLIC, isFork: false) {
        pageInfo { hasNextPage endCursor }
        nodes {
          name
          stargazerCount
          languages(first: 100) { edges { size node { name } } }
        }
      }
    }
  }`

const token = process.env.GITHUB_TOKEN
if (!token) {
  console.log('GITHUB_TOKEN is not set, so nothing was fetched. The cards will use sample data.')
  process.exit(0)
}

async function ask(query, variables) {
  const response = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'user-agent': 'profile-cards' },
    body: JSON.stringify({ query, variables })
  })
  if (!response.ok) throw new Error(`GitHub answered ${response.status}: ${await response.text()}`)
  const { data, errors } = await response.json()
  if (errors) throw new Error(errors.map(error => error.message).join('\n'))
  return data.user
}

async function fetchRepositories(login) {
  const repositories = []
  let after = null
  do {
    const { repositories: page } = await ask(REPOSITORIES, { login, after })
    repositories.push(...page.nodes)
    after = page.pageInfo.hasNextPage ? page.pageInfo.endCursor : null
  } while (after)
  return repositories
}

// GitHub only counts contributions over spans of up to a year, so all-time totals are added up year by year.
// A personal token also sees private repos, which are skipped so every token gives the same public numbers.
async function fetchTotals(login, years) {
  const kinds = { commits: 'commitContributions', pullRequests: 'pullRequestContributions', issues: 'issueContributions' }
  const byRepository = Object.entries(kinds).map(([name, field]) => `
      ${name}: ${field}ByRepository(maxRepositories: 100) { repository { isPrivate } contributions { totalCount } }`)
  const fields = years.map(year => `
    y${year}: contributionsCollection(from: "${year}-01-01T00:00:00Z", to: "${year}-12-31T23:59:59Z") {${byRepository.join('')}
    }`)
  const perYear = Object.values(await ask(`query ($login: String!) { user(login: $login) { ${fields.join('')} } }`, { login }))
  const count = kind => perYear.flatMap(year => year[kind])
    .filter(({ repository }) => !repository.isPrivate)
    .reduce((total, { contributions }) => total + contributions.totalCount, 0)
  return Object.fromEntries(Object.keys(kinds).map(kind => [kind, count(kind)]))
}

function countLanguages(repositories) {
  const bytes = new Map()
  for (const { languages } of repositories) {
    for (const { size, node } of languages.edges) bytes.set(node.name, (bytes.get(node.name) ?? 0) + size)
  }
  return [...bytes].map(([name, size]) => ({ name, size })).sort((a, b) => b.size - a.size)
}

const { username } = JSON.parse(await readFile(new URL('config.json', import.meta.url), 'utf8'))
const profile = await ask(PROFILE, { login: username })
const { contributionYears, contributionCalendar } = profile.contributionsCollection
const repositories = await fetchRepositories(username)

// The profile repo only holds the code that draws these cards, so it would skew the languages.
const projects = repositories.filter(({ name }) => name.toLowerCase() !== username.toLowerCase())

const github = {
  totals: {
    ...(await fetchTotals(username, contributionYears)),
    stars: repositories.reduce((total, { stargazerCount }) => total + stargazerCount, 0),
    repositories: repositories.length,
    followers: profile.followers.totalCount
  },
  calendar: {
    total: contributionCalendar.totalContributions,
    days: contributionCalendar.weeks.flatMap(week => week.contributionDays).map(day => ({
      date: day.date,
      count: day.contributionCount,
      level: LEVELS.indexOf(day.contributionLevel)
    }))
  },
  languages: countLanguages(projects)
}

await mkdir(new URL('data/', import.meta.url), { recursive: true })
await writeFile(new URL('data/github.json', import.meta.url), JSON.stringify(github, null, 2))
console.log(`Saved ${github.calendar.total} contributions and ${repositories.length} repositories for ${username}.`)
