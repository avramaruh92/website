// Builds the static site into _site/ from src/index.html and data/*.json. No dependencies.
// Fails (exit 1) on invalid data, so a bad entry never reaches the live site: the last good deploy stays up.
import { readFile, writeFile, mkdir, cp, rm, access, readdir } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const p = rel => new URL(rel, root);
const exists = async rel => access(p(rel)).then(() => true, () => false);

const config = JSON.parse(await readFile(p('site.config.json'), 'utf8'));
if (!/^https:\/\/[a-z0-9.-]+\/([a-z0-9._-]+\/)*$/i.test(config.url)) throw new Error('site.config.json url must be https and end with /');

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const httpsUrl = (u, host) => { try { const x = new URL(u); return x.protocol === 'https:' && (!host || x.hostname === host) ? x.href : null; } catch { return null; } };
const fmtDate = iso => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const shortDate = iso => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const errors = [];

// ---------- GitHub ----------
let gh = null;
if (await exists('data/github.json')) gh = JSON.parse(await readFile(p('data/github.json'), 'utf8'));

function renderGithub(d) {
  if (!d || !Array.isArray(d.days) || d.days.length < 300) return '';
  const days = d.days;
  const step = 13, cell = 10, left = 30, top = 18;
  const w0 = new Date(days[0].date + 'T00:00:00Z').getUTCDay(); // calendar rows start on Sunday
  const nonzero = days.map(x => x.count).filter(Boolean).sort((a, b) => a - b);
  const q = f => nonzero.length ? nonzero[Math.min(nonzero.length - 1, Math.floor(f * nonzero.length))] : 1;
  const t1 = q(0.25), t2 = q(0.5), t3 = q(0.75);
  const level = c => (c === 0 ? 0 : c <= t1 ? 1 : c <= t2 ? 2 : c <= t3 ? 3 : 4);
  const months = [];
  const rects = days.map((x, i) => {
    const pos = i + w0, col = Math.floor(pos / 7), row = pos % 7;
    const dt = new Date(x.date + 'T00:00:00Z');
    if (dt.getUTCDate() <= 7 && row === 0 || i === 0 && dt.getUTCDate() <= 14) {
      const label = dt.toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' });
      if (!months.length || months[months.length - 1].label !== label) months.push({ col, label });
    }
    return `<rect x="${left + col * step}" y="${top + row * step}" width="${cell}" height="${cell}" rx="2" class="l${level(x.count)}"><title>${x.count} on ${esc(fmtDate(x.date))}</title></rect>`;
  }).join('');
  const cols = Math.floor((days.length - 1 + w0) / 7) + 1;
  const width = left + cols * step, height = top + 7 * step;
  const monthText = months.filter((m, i) => i === 0 || m.col - months[i - 1].col >= 3)
    .map(m => `<text x="${left + m.col * step}" y="11">${esc(m.label)}</text>`).join('');
  const dayText = [[1, 'Mon'], [3, 'Wed'], [5, 'Fri']].map(([r, l]) => `<text x="0" y="${top + r * step + 9}">${l}</text>`).join('');
  const t = d.totals || {};
  const profile = httpsUrl(d.profileUrl, 'github.com') || 'https://github.com/avramaruh92';
  const legend = [0, 1, 2, 3, 4].map(l => `<span class="gh-sq l${l}"></span>`).join('');

  return `<h3 class="sub-h">GitHub activity</h3>
        <p class="gh-lead"><strong>${esc(Number(t.last30).toLocaleString('en-GB'))}</strong> contributions in the last 30 days, <strong>${esc(Number(t.year).toLocaleString('en-GB'))}</strong> in the last year. Updated every day.</p>
        <div class="card gh-card">
          <div class="gh-scroll">
            <svg class="gh-cal" viewBox="0 0 ${width} ${height}" role="img" aria-label="GitHub contribution calendar: ${esc(t.year)} contributions in the last year, ${esc(t.last30)} in the last 30 days">${monthText}${dayText}${rects}</svg>
          </div>
          <div class="gh-legend"><a href="${esc(profile)}" target="_blank" rel="noopener me">See it on GitHub</a><span class="gh-scale" aria-hidden="true">Less ${legend} More</span></div>
        </div>`;
}

// ---------- LinkedIn ----------
const URN = /^urn:li:(activity|share|ugcPost):\d{10,25}$/;
let li = JSON.parse(await readFile(p('data/linkedin.json'), 'utf8'));
if (!Array.isArray(li)) errors.push('linkedin.json must be an array');
else li.forEach((e, i) => {
  const where = `linkedin.json[${i}]`;
  if (!e || typeof e !== 'object') return errors.push(`${where}: not an object`);
  if (!URN.test(e.urn || '')) errors.push(`${where}: bad urn`);
  if (!httpsUrl(e.url, 'www.linkedin.com')) errors.push(`${where}: url must be https://www.linkedin.com/...`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(e.date || '') || isNaN(Date.parse(e.date))) errors.push(`${where}: date must be YYYY-MM-DD`);
  if (e.headline != null && (typeof e.headline !== 'string' || e.headline.length > 200)) errors.push(`${where}: headline must be text up to 200 characters`);
  if (e.hidden != null && typeof e.hidden !== 'boolean') errors.push(`${where}: hidden must be true or false`);
});
const urns = Array.isArray(li) ? li.map(e => e && e.urn) : [];
if (new Set(urns).size !== urns.length) errors.push('linkedin.json: duplicate urn');

function renderLinkedin(list) {
  const shown = list.filter(e => !e.hidden).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3);
  const profile = 'https://www.linkedin.com/in/avram-aruh';
  const body = shown.length
    ? `<div class="li-grid">${shown.map(e => {
        const embed = `https://www.linkedin.com/embed/feed/update/${e.urn}`;
        const title = e.headline || 'LinkedIn post';
        return `<article class="card li-card">
            <time datetime="${esc(e.date)}">${esc(fmtDate(e.date))}</time>
            <p class="headline">${esc(title)}</p>
            <div class="li-actions">
              <button type="button" class="btn btn-ghost" data-li-embed="${esc(embed)}" data-li-title="${esc(title)}" hidden>Show post here</button>
              <a class="text-link" href="${esc(httpsUrl(e.url, 'www.linkedin.com'))}" target="_blank" rel="noopener">Read on LinkedIn</a>
            </div>
            <p class="li-note">"Show post here" loads content from LinkedIn.</p>
          </article>`;
      }).join('')}</div>
        <p class="li-more"><a class="text-link" href="${profile}/recent-activity/all/" target="_blank" rel="noopener me">More posts on LinkedIn</a></p>`
    : `<div class="card li-empty"><p>I post about customer success, automation and remote CS roles.</p><a class="btn btn-primary" href="${profile}" target="_blank" rel="noopener me">Follow on LinkedIn</a></div>`;
  return `<section id="linkedin" aria-labelledby="linkedin-h">
      <div class="section-inner">
        <h2 id="linkedin-h">Latest posts</h2>
        ${body}
      </div>
    </section>`;
}

// ---------- Guides ----------
// Each src/guides/<slug>.html starts with a <!-- {json} --> meta block, then the article body (plain HTML).
// "draft": true pages are checked but only built with DRAFTS=1 (local preview), never listed or deployed otherwise.
const showDrafts = process.env.DRAFTS === '1';
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const guides = [];
const GLANCE = [['solves', 'Solves'], ['you_get', 'You get'], ['time', 'Time to build'], ['you_need', 'You need']];
if (await exists('src/guides/')) {
  for (const f of (await readdir(p('src/guides/'))).filter(f => f.endsWith('.html')).sort()) {
    const where = `src/guides/${f}`;
    const raw = await readFile(p(where), 'utf8');
    const m = raw.match(/^<!--\s*(\{[\s\S]*?\})\s*-->\s*/);
    if (!m) { errors.push(`${where}: must start with a <!-- {json} --> meta block`); continue; }
    let meta;
    try { meta = JSON.parse(m[1]); } catch { errors.push(`${where}: meta block is not valid JSON`); continue; }
    const slug = f.slice(0, -'.html'.length);
    if (!SLUG.test(slug)) errors.push(`${where}: file name must be lowercase-with-dashes`);
    for (const k of ['title', 'description', 'level']) if (typeof meta[k] !== 'string' || !meta[k].trim()) errors.push(`${where}: ${k} is required`);
    if (typeof meta.description === 'string' && meta.description.length > 200) errors.push(`${where}: description must be up to 200 characters`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(meta.date || '') || isNaN(Date.parse(meta.date))) errors.push(`${where}: date must be YYYY-MM-DD`);
    if (!Number.isInteger(meta.minutes) || meta.minutes < 1) errors.push(`${where}: minutes must be a whole number`);
    if (meta.draft != null && typeof meta.draft !== 'boolean') errors.push(`${where}: draft must be true or false`);
    // Optional: "order" (reading order, 1 first; unordered guides follow, newest first) and "builds_on" (slug of an earlier guide).
    if (meta.order != null && (!Number.isInteger(meta.order) || meta.order < 1)) errors.push(`${where}: order must be a whole number from 1`);
    if (meta.builds_on != null && (typeof meta.builds_on !== 'string' || !SLUG.test(meta.builds_on))) errors.push(`${where}: builds_on must be a guide slug`);
    // Optional "glance": the At a glance box under the meta line. All four fields, short plain text.
    if (meta.glance != null) {
      const g = meta.glance;
      if (typeof g !== 'object' || Array.isArray(g)) errors.push(`${where}: glance must be an object`);
      else {
        for (const k of Object.keys(g)) if (!GLANCE.some(([key]) => key === k)) errors.push(`${where}: glance.${k} is not a known field`);
        for (const [k] of GLANCE) if (typeof g[k] !== 'string' || !g[k].trim() || g[k].length > 140) errors.push(`${where}: glance.${k} is required, up to 140 characters`);
      }
    }
    if (meta.draft && !showDrafts) continue;
    guides.push({ ...meta, slug, body: raw.slice(m[0].length) });
  }
}
for (const g of guides) if (g.builds_on && !guides.some(o => o.slug === g.builds_on)) errors.push(`src/guides/${g.slug}.html: builds_on "${g.builds_on}" is not a built guide`);
// Glossary links (class "term") must point at an id that exists on the Start here page.
const startPage = guides.find(g => g.slug === 'n8n-start-here');
const termIds = new Set(startPage ? [...startPage.body.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]) : []);
for (const g of guides) for (const [, id] of g.body.matchAll(/class="term" href="\.\.\/n8n-start-here\/#([^"]*)"/g)) {
  if (!termIds.has(id)) errors.push(`src/guides/${g.slug}.html: glossary link #${id} has no anchor on n8n-start-here`);
}
const rank = g => g.order ?? Infinity;
const START_SLUG = 'n8n-start-here';
guides.sort((a, b) => rank(a) - rank(b) || b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug));

function renderGuides(list) {
  if (!list.length) return '';
  return `<section id="guides" aria-labelledby="guides-h">
      <div class="section-inner">
        <h2 id="guides-h">n8n, done properly</h2>
        <p class="lead">Automations that tell you when something needs your attention. New to n8n? Start with the first one.</p>
        <div class="guide-grid">${list.map(g => `
          <a class="card guide-card" href="guides/${esc(g.slug)}/">
            <span class="guide-kicker">${esc(g.level)}, ${esc(g.minutes)} min read${g.draft ? ', draft' : ''}</span>
            <span class="guide-title">${esc(g.title)}</span>
            <span class="guide-desc">${esc(g.description)}</span>
            <span class="guide-more">Read the guide</span>
          </a>`).join('')}
        </div>
      </div>
    </section>`;
}

if (errors.length) { console.error('Build stopped, invalid data:\n- ' + errors.join('\n- ')); process.exit(1); }

// ---------- Page ----------
const now = new Date();
const jsonLd = {
  '@context': 'https://schema.org',
  '@type': 'ProfilePage',
  url: config.url,
  mainEntity: {
    '@type': 'Person',
    name: 'Avram Aruh',
    jobTitle: 'Senior Customer Success Manager',
    worksFor: { '@type': 'Organization', name: 'Infraspeak' },
    address: { '@type': 'PostalAddress', addressLocality: 'Porto', addressCountry: 'PT' },
    url: config.url,
    image: config.url + 'assets/avram-aruh-800.webp',
    email: 'mailto:hello@avramaruh.dev',
    sameAs: ['https://www.linkedin.com/in/avram-aruh', 'https://github.com/avramaruh92'],
    knowsLanguage: ['tr', 'en', 'pt'],
    knowsAbout: ['Customer Success', 'Account Management', 'Net Revenue Retention', 'Customer Onboarding', 'n8n', 'REST APIs', 'Python', 'AI-enabled workflows'],
  },
};

const hasLinkedin = li.some(e => !e.hidden);
let html = await readFile(p('src/index.html'), 'utf8');
const vars = {
  SITE_URL: esc(config.url),
  BUILD_ID: now.getTime().toString(36),
  JSON_LD: JSON.stringify(jsonLd).replace(/</g, '\\u003c'),
  NAV_LINKEDIN: hasLinkedin ? '<li><a href="#linkedin">Posts</a></li>' : '',
  NAV_GUIDES: guides.length ? '<li><a href="#guides">Guides</a></li>' : '',
  GUIDES_SECTION: renderGuides(guides),
  GITHUB_SECTION: renderGithub(gh),
  // Apple's official badge when present (assets/badges/app-store-black.svg), else a plain button.
  APP_STORE_BADGE: (await exists('assets/badges/app-store-black.svg'))
    ? '<img src="assets/badges/app-store-black.svg" alt="Download on the App Store" width="120" height="40">'
    : '<span class="btn btn-primary">Download on the App Store</span>',
  LINKEDIN_SECTION: renderLinkedin(li),
  YEAR: String(now.getUTCFullYear()),
  UPDATED_ISO: now.toISOString(),
  UPDATED: fmtDate(now.toISOString()),
};
// {{TENURE_SINCE_YYYY_MM}}: time in a current role, counted like LinkedIn (start and current month both count).
// The site rebuilds daily, so it stays right on its own.
const tenure = (y, m) => {
  const months = (now.getUTCFullYear() - y) * 12 + (now.getUTCMonth() + 1 - m) + 1;
  if (months < 1 || m < 1 || m > 12) throw new Error(`tenure start ${y}-${m} is in the future or invalid`);
  const yrs = Math.floor(months / 12), mos = months % 12;
  return [yrs && `${yrs} yr${yrs > 1 ? 's' : ''}`, mos && `${mos} mo${mos > 1 ? 's' : ''}`].filter(Boolean).join(' ');
};
html = html.replace(/\{\{([A-Z0-9_]+)\}\}/g, (m, k) => {
  const t = k.match(/^TENURE_SINCE_(\d{4})_(\d{2})$/);
  if (t) return tenure(Number(t[1]), Number(t[2]));
  if (!(k in vars)) throw new Error(`unknown placeholder ${m}`);
  return vars[k];
});

await rm(p('_site/'), { recursive: true, force: true });
await mkdir(p('_site/'), { recursive: true });
await writeFile(p('_site/index.html'), html);
for (const dir of ['css', 'js', 'assets']) await cp(p(dir + '/'), p(`_site/${dir}/`), { recursive: true });

const guideTpl = guides.length ? await readFile(p('src/guide.html'), 'utf8') : '';
for (const g of guides) {
  const canonical = `${config.url}guides/${g.slug}/`;
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'TechArticle',
    headline: g.title,
    description: g.description,
    datePublished: g.date,
    url: canonical,
    ...(['Beginner', 'Intermediate', 'Expert'].includes(g.level) ? { proficiencyLevel: g.level } : {}),
    author: { '@type': 'Person', name: 'Avram Aruh', url: config.url },
  };
  const base = g.builds_on && guides.find(o => o.slug === g.builds_on);
  const gv = {
    TITLE: esc(g.title),
    DESCRIPTION: esc(g.description),
    CANONICAL: esc(canonical),
    SITE_URL: esc(config.url),
    BASE: '../../',
    BUILD_ID: vars.BUILD_ID,
    JSON_LD: JSON.stringify(ld).replace(/</g, '\\u003c'),
    LEVEL: esc(g.level),
    MINUTES: esc(g.minutes),
    DATE_ISO: esc(g.date),
    DATE: esc(fmtDate(g.date)),
    BUILDS_ON: base ? `<p class="guide-builds">Builds on <a href="../${esc(base.slug)}/">${esc(base.title)}</a></p>` : '',
    GLANCE: g.glance ? `<dl class="glance" aria-label="At a glance">${GLANCE.map(([k, label]) => `
        <div><dt>${label}</dt><dd>${esc(g.glance[k])}</dd></div>`).join('')}
      </dl>` : '',
    // Every guide but the Start here page itself points newcomers to it.
    START_HERE: g.slug !== START_SLUG && guides.some(o => o.slug === START_SLUG)
      ? ` <span class="guide-start">New to n8n? <a href="../${START_SLUG}/">Start here</a></span>` : '',
    YEAR: vars.YEAR,
    BODY: g.body, // trusted HTML from the repo; inserted in the same pass, so its {{ }} text is never re-read
  };
  const page = guideTpl.replace(/\{\{([A-Z_]+)\}\}/g, (m, k) => {
    if (!(k in gv)) throw new Error(`guide template: unknown placeholder ${m}`);
    return gv[k];
  });
  await mkdir(p(`_site/guides/${g.slug}/`), { recursive: true });
  await writeFile(p(`_site/guides/${g.slug}/index.html`), page);
}

await writeFile(p('_site/.nojekyll'), '');
await writeFile(p('_site/robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${config.url}sitemap.xml\n`);
const sitemapUrls = [[config.url, now.toISOString().slice(0, 10)], ...guides.filter(g => !g.draft).map(g => [`${config.url}guides/${g.slug}/`, g.date])];
await writeFile(p('_site/sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${sitemapUrls.map(([u, d]) => `<url><loc>${esc(u)}</loc><lastmod>${d}</lastmod></url>`).join('')}</urlset>\n`);
if (await exists('CNAME')) await cp(p('CNAME'), p('_site/CNAME'));
console.log(`built _site/ (${gh ? 'with' : 'without'} GitHub data, ${li.filter(e => !e.hidden).length} LinkedIn posts, ${guides.length} guides${showDrafts ? ' incl. drafts' : ''})`);
