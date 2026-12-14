# Guide voice and style

The one place for how guides read and look. The steps to make one: `pipeline.md`.

## Reader
A customer success manager who has never built an automation. They know their tools and their customers, not n8n. They read to fix a problem they have this week.

## Voice
- Short and confident. Say what to do, then why in one line. No hedging, no disclaimers nobody asked for.
- Lead with the problem in the reader's words ("the report never came"), not the technique.
- Titles name the outcome, not the method: "Know when an automation silently stops running", not "Heartbeats in n8n".
- Plain words. A term the glossary doesn't cover gets a few words of explanation where it first appears, or goes in an "Under the hood" fold.

## Privacy
Examples use public data (public APIs, status pages) and invented names. Nothing from Avram's day job: no employer, customer, vendor or product details, no real figures, no incidents. Keep the lesson, drop the story. Tool-neutral where possible: Slack, Google Chat, Discord and ntfy side by side.

## Shape
1. Lead paragraph (`<p class="lead">`): the problem and the fix in three or four sentences.
2. The sample alert (alert guides only), then the flow diagram (every guide that builds a workflow).
3. What you need, if more than n8n and a chat webhook.
4. Numbered steps as `<h2>`, one `<h3>` per node, named as it appears on the canvas.
5. Test it (alert guides): how to check it works before relying on it.
6. "The traps" (`<h2>`, a list of pitfalls), then "Why it's built this way" (`<h2>`, the design reasons). Both are always shown; an "Under the hood" fold is extra detail inside a step.

About 800 to 1,400 words of prose. No screenshots: the flow diagram stands in.

## Meta block
The file starts with `<!-- { json } -->`. The build checks every field and stops on a bad one.
- `title`, `description` (up to 200 characters), `level`, `minutes` (reading time, whole number), `date` (YYYY-MM-DD, set to the publish day at stage 5), `draft`.
- `level`: `Beginner`, `Intermediate` or `Expert`. Another label (such as `Fix-it guide`) only for a guide that fixes a problem instead of building something.
- Optional: `order` (reading order: Start here is 1, a new guide takes the next free number), `builds_on` (slug of an earlier guide the reader needs first).
- `glance`: the At a glance box. All four fields, plain text, up to 140 characters each: `solves`, `you_get`, `time` (build time, an honest estimate), `you_need`.

## Parts
- **Sample alert**, under the lead of every alert guide, in the exact format the workflow sends:
  `<figure class="sample-alert"><figcaption>What lands in your chat</figcaption><div class="sample-alert-msg">...</div></figure>`. A link in the message is `<span class="sample-link">`.
- **Flow diagram**: `<figure class="flow" aria-label="Workflow diagram: ...">` with one `<div class="flow-node"><span class="flow-kind">Node type</span>What it does</div>` per node. Add `flow-long` for six or more nodes, `flow-source` for a node outside the workflow.
- **Glossary links**: the first prose use of a term in each guide links to its anchor in Start here: `<a class="term" href="../n8n-start-here/#webhook">webhook</a>`. Never in code, headings, bold node names or diagrams. A new term gets a `<dt id="...">` in `n8n-start-here.html` first.
- **Code**: before every Code node, one plain line: "Paste the code as-is." plus the Mode to set. The reader changes at most the first line.
- **Under the hood**: `<details><summary>Under the hood</summary>...</details>` for the why that a builder wants and a CSM can skip.
- **Labels**: n8n's own settings and values in bold (**Mode**, **Run Once for All Items**); names the guide gives to workflows and nodes in italics (*Error handler*, *Compare*). Each trap starts with a bold one-sentence summary.
