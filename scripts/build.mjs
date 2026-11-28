// Builds the static site into _site/ from src/index.html and data/*.json. No dependencies.
// Fails (exit 1) on invalid data, so a bad entry never reaches the live site: the last good deploy stays up.
import { readFile, writeFile, mkdir, cp, rm, access } from 'node:fs/promises';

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
          <div class="gh-legend"><a href="${esc(profile)}" target="_blank" rel="noopener me">See it on GitHub &rarr;</a><span class="gh-scale" aria-hidden="true">Less ${legend} More</span></div>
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
              <a class="text-link" href="${esc(httpsUrl(e.url, 'www.linkedin.com'))}" target="_blank" rel="noopener">Read on LinkedIn &rarr;</a>
            </div>
            <p class="li-note">"Show post here" loads content from LinkedIn.</p>
          </article>`;
      }).join('')}</div>
        <p class="li-more"><a class="text-link" href="${profile}/recent-activity/all/" target="_blank" rel="noopener me">More posts on LinkedIn &rarr;</a></p>`
    : `<div class="card li-empty"><p>I post about customer success, automation and remote CS roles.</p><a class="btn btn-primary" href="${profile}" target="_blank" rel="noopener me">Follow on LinkedIn</a></div>`;
  return `<section id="linkedin" class="band" aria-labelledby="linkedin-h">
      <div class="section-inner">
        <p class="section-label">LinkedIn</p>
        <h2 id="linkedin-h">Latest Posts</h2>
        ${body}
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
    email: 'mailto:avram.aruh@gmail.com',
    sameAs: ['https://www.linkedin.com/in/avram-aruh', 'https://github.com/avramaruh92'],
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
html = html.replace(/\{\{([A-Z_]+)\}\}/g, (m, k) => {
  if (!(k in vars)) throw new Error(`unknown placeholder ${m}`);
  return vars[k];
});

await rm(p('_site/'), { recursive: true, force: true });
await mkdir(p('_site/'), { recursive: true });
await writeFile(p('_site/index.html'), html);
for (const dir of ['css', 'js', 'assets']) await cp(p(dir + '/'), p(`_site/${dir}/`), { recursive: true });
await writeFile(p('_site/.nojekyll'), '');
await writeFile(p('_site/robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${config.url}sitemap.xml\n`);
await writeFile(p('_site/sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${esc(config.url)}</loc><lastmod>${now.toISOString().slice(0, 10)}</lastmod></url></urlset>\n`);
if (await exists('CNAME')) await cp(p('CNAME'), p('_site/CNAME'));
console.log(`built _site/ (${gh ? 'with' : 'without'} GitHub data, ${li.filter(e => !e.hidden).length} LinkedIn posts)`);
