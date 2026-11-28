# website

Source of Avram Aruh's personal site. Plain HTML and CSS, built by a small Node script with no dependencies, hosted on GitHub Pages.

- `src/index.html`: page template (content lives here).
- `css/`, `js/`, `assets/`: copied as they are.
- `data/github.json`: last 30 days of public GitHub activity, refreshed daily by the workflow. Private repositories are never named, only counted.
- `data/linkedin.json`: LinkedIn posts shown on the page (added by an automation; entries are checked at build time).
- `site.config.json`: the site's public URL (canonical link, social preview, sitemap).
- `.github/workflows/build.yml`: daily at 05:17 UTC, on every push and on demand: fetch, build, deploy.

Local preview:

    GITHUB_TOKEN=$(gh auth token) node scripts/fetch-github.mjs
    node scripts/build.mjs
    python3 -m http.server 8765 --directory _site
