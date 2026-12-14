# avramaruh.dev

Avram Aruh's personal site: CV, n8n guides for customer success teams, his latest LinkedIn posts and GitHub activity. Plain HTML and CSS, built by one Node script with no dependencies, deployed to GitHub Pages at https://avramaruh.dev/.

## Hard rules
- This repo is public, drafts included. Nothing private goes in: no home-server or network details, private repo names, tokens, personal email addresses, notes, mail, lead or customer data.
- Avram's day job stays generic: no employer, customer, vendor or product details, no real figures or names, no work stories. Keep the lesson, drop the story.
- A push to `main` deploys the live site. Commit and push only with Avram's OK.
- Only `_site/` is published: `scripts/build.mjs` builds it, `.github/workflows/build.yml` uploads it. Root files like this one and `docs/` are never served. `css/`, `js/` and `assets/` are copied as they are, so nothing but site files goes there.
- `data/github.json` is written by the daily workflow, `data/linkedin.json` by an automation. Don't hand-edit them except to fix a bad entry.
- Public copy is short and confident: claims, not explanations. No disclaimers nobody asked for.

## Commands
```
node scripts/build.mjs                          # build _site/; exits 1 on invalid data or guide meta
DRAFTS=1 node scripts/build.mjs                 # also build draft guides (local preview only)
python3 -m http.server 8765 --directory _site   # preview at http://127.0.0.1:8765/
GITHUB_TOKEN=$(gh auth token) node scripts/fetch-github.mjs   # optional: fresh GitHub data
```
The build is the only automated check. There are no tests and no dependencies to install.

## Where to go, by task
| Task | Read first | Edit |
|---|---|---|
| Add or change a guide | `docs/guides/pipeline.md`, `docs/guides/style.md` | `src/guides/<slug>.html` |
| Home page, CV, projects copy | | `src/index.html` (`{{PLACEHOLDERS}}` are filled by the build) |
| Guide page shell: nav, call to action, footer | | `src/guide.html` |
| Styles (light and dark, mobile first) | | `css/styles.css` |
| Menu, animations, LinkedIn click-to-load | | `js/main.js` |
| Build, data checks, JSON-LD, sitemap | | `scripts/build.mjs` |
| GitHub calendar data (private repos counted, never named) | | `scripts/fetch-github.mjs` |
| Deploy triggers: push, daily 05:17 UTC, manual | | `.github/workflows/build.yml` |
| Site URL (canonical, social preview, sitemap) | | `site.config.json` |

## Couplings
- The GitHub calendar animation in `js/main.js` reads each cell's x position; it must match `renderGithub` in `scripts/build.mjs` (left 30, step 13).
- `{{TENURE_SINCE_YYYY_MM}}` in `src/index.html` shows time in the current role and updates with the daily build. When the role ends, replace it with an end date.
- Guide pages link to the glossary anchors in `src/guides/n8n-start-here.html`. Renaming an anchor breaks those links.

## Status
- A guide's status is its `"draft"` flag. There is no other tracker.
- Whether a change is live: the Actions run for the commit, then the page itself.

## Before you call it done
- Build is green. Layout changes checked at 375 px and desktop, light and dark.
- `git status` shows only the files you meant to change.
- Show Avram the diff. Commit after his OK, push after a second OK.
