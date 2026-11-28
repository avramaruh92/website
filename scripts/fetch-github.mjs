// Fetches Avram's public GitHub contribution calendar (last year) and writes data/github.json.
// Needs GITHUB_TOKEN (the Actions built-in token is enough). No dependencies.
// Same numbers as the public profile: private work appears only as anonymous daily counts
// (profile setting "Private contributions" is on); no repository names or commit messages are stored.
import { readFile, writeFile } from 'node:fs/promises';

const LOGIN = 'avramaruh92';
const OUT = new URL('../data/github.json', import.meta.url);
const token = process.env.GITHUB_TOKEN;
if (!token) { console.error('GITHUB_TOKEN missing'); process.exit(1); }

const query = `query($login:String!){
  user(login:$login){
    url
    contributionsCollection{
      contributionCalendar{ totalContributions weeks{ contributionDays{ date weekday contributionCount } } }
    }
  }
}`;

async function gql() {
  for (let attempt = 1; attempt <= 3; attempt++) {
    const res = await fetch('https://api.github.com/graphql', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'User-Agent': 'website-build' },
      body: JSON.stringify({ query, variables: { login: LOGIN } }),
    });
    const body = await res.json().catch(() => ({}));
    if (res.ok && body.data && body.data.user && !body.errors) return body.data.user;
    console.error(`attempt ${attempt}: HTTP ${res.status}`, JSON.stringify(body.errors || body).slice(0, 500));
    if (body.errors && res.ok) break; // a query error will not fix itself
    await new Promise(r => setTimeout(r, attempt * 5000));
  }
  throw new Error('GitHub GraphQL failed');
}

const u = await gql();
const cal = u.contributionsCollection.contributionCalendar;
const days = cal.weeks.flatMap(w => w.contributionDays).map(d => ({ date: d.date, count: d.contributionCount }));
if (days.length < 300) throw new Error(`calendar too short (${days.length} days)`);

const last30 = days.slice(-30);
const out = {
  generatedAt: new Date().toISOString(),
  profileUrl: u.url,
  totals: {
    year: cal.totalContributions,
    last30: last30.reduce((n, d) => n + d.count, 0),
    activeDays30: last30.filter(d => d.count > 0).length,
  },
  days,
};

// Write only when something other than the timestamp changed (keeps the Git history quiet).
let old = null;
try { old = JSON.parse(await readFile(OUT, 'utf8')); } catch {}
const strip = o => JSON.stringify({ ...o, generatedAt: undefined });
if (old && strip(old) === strip(out)) {
  console.log('github.json unchanged');
} else {
  await writeFile(OUT, JSON.stringify(out) + '\n');
  console.log(`github.json written: ${out.totals.year} in the last year, ${out.totals.last30} in the last 30 days`);
}
