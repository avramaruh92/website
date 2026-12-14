# Guide pipeline

Five stages, in order. Each ends in a file or a check, so whoever picks it up next starts from the file, not from memory. How a guide reads and looks: `style.md`. A guide's status is its `"draft"` flag: `true` until stage 5.

## 1. Brief
- **In:** a topic from Avram.
- **Job:** create `src/guides/n8n-<topic>.html` (lowercase with dashes; the file name is the slug and the URL, `/guides/<slug>/`). Copy the meta block of `n8n-heartbeats.html` as a template and fill it (fields in `style.md`), with `"draft": true`. Below it, the `<h2>` outline, numbered as in the Shape. Choose an example built on public data with invented names.
- **Out:** the file: meta block with its `glance` fields, outline. No prose yet.
- **Check:** Avram approves the title, the four glance fields and the outline. Nothing in the example traces back to his job.

## 2. Draft
- **In:** the approved brief.
- **Job:** write the body to `style.md`. Build the example from scratch on an n8n instance Avram provides, so node names and settings are exactly what the reader will see. The guide never describes that instance.
- **Out:** the full guide file, still a draft.
- **Check:** every node has its own `<h3>` with exact settings; every Code node has a "Paste the code as-is" line and its Mode; an alert guide has the sample alert under the lead and ends its steps with a Test it section.

## 3. Plain-language check
- **In:** the draft.
- **Job:** read it as a customer success manager who has never opened n8n. Fix what they would stop at.
- **Out:** the revised file.
- **Check:** the first prose use of each glossary term links to Start here; any other jargon is explained in a few words, moved into an "Under the hood" fold, or added to the glossary; from the lead and sample alone, a CSM can say what they will get.

## 4. Build and validate
- **In:** the revised file.
- **Job:** `DRAFTS=1 node scripts/build.mjs`, preview, read the page top to bottom. If the example is new, run it once in n8n.
- **Out:** a green build and a preview Avram has read.
- **Check:** the build exits 0 (it checks the meta block, `builds_on` and glossary anchors; not length or wording); the page works at 375 px and on desktop, light and dark; the example ran; Avram has read the preview.

## 5. Publish
- **In:** a checked draft.
- **Job:** set `"draft": false` and `date` to today. If it solves a new problem, add a row to "Which guide first" in `n8n-start-here.html`. Build without `DRAFTS`, show Avram the diff.
- **Out:** one commit after Avram OKs the diff, pushed after he OKs the push.
- **Check:** the Actions run is green (`gh run list --limit 1`, about two minutes); the guide's URL answers 200, it is listed on the home page and in `sitemap.xml`.
