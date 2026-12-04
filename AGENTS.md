# Blog — blog.abhipraya.dev

Hugo static site with Solarized theme (light/dark), Mermaid diagram support, deployed to `https://blog.abhipraya.dev/`.

## Project Structure

```
content/posts/       — Blog posts (Markdown)
content/ppl/         — PPL course blogs (part-a/, part-b/, part-c/). Every page is noindex via a cascade in ppl/_index.md;
                       part-b/ and part-c/ are also unlisted (build.list: never), reachable only by URL
content/private/     — Password-protected posts (client-side SHA-256 gate)
content/about.md     — About page
notes/               — Scratch notes for drafting posts (gitignored, not rendered)
                       When asked to save/take notes for a blog post, write them here
                       Naming: kebab-case topic slug (e.g., tdd-qa-advanced-tooling.md)
                       Ticket prefix optional (e.g., sira-110-tdd-qa-advanced-tooling.md)
notes/gists/         - Neutralized copies of scripts and agent skills staged for public gists (gitignored)
archive/ppl/part-a/  — Archived Part A evidence-text drafts (NOT rendered by Hugo)
static/images/             — Original images (referenced as /images/filename.png in markdown)
static/images/compressed/  — Auto-generated WebP versions (served by Hugo render hooks)
assets/css/main.css        — All custom CSS (Solarized palette, layout, responsive)
layouts/_default/baseof.html  — Base template (dark mode, Mermaid init)
layouts/_default/_markup/render-codeblock-mermaid.html — Mermaid render hook
assets/js/mermaid-sketch.js — Mermaid sketch look: role tints, fonts, ELK config, rough.js pass
layouts/_default/_markup/render-image.html — WebP image render hook
layouts/shortcodes/figure.html — Custom figure shortcode with WebP support
scripts/convert-images.sh  — Image-to-WebP conversion script
.githooks/pre-commit       — Auto-converts staged images to WebP on commit
hugo.toml                  — Hugo config
worker/                    — Cloudflare Worker in front of the static assets (Markdown content negotiation)
layouts/_default/single.md — Markdown twin of every page (served as /<page>/index.md)
layouts/index.md           — Markdown twin of the home page
static/fonts/              — Self-hosted Ubuntu/Ubuntu Mono woff2 fonts, plus Shantell Sans (diagram labels, SIL OFL)
```

The `archive/` directory sits outside `content/`, so Hugo ignores it entirely. Archived files are old evidence-style drafts kept as reference material for writing proper blogs.

## Feature Toggles (hugo.toml `[params]`)

| Param | Default | Description |
|-------|---------|-------------|
| `showTagsOnHomepage` | `false` | Show tag pills below post titles on the homepage |

## Section List Options (front matter in `_index.md`)

| Field | Default | Description |
|-------|---------|-------------|
| `sort_by` | `"date"` | Field to sort by: `"date"` or `"title"` |
| `sort_order` | `"asc"` | Set `"desc"` to reverse the result. With `sort_by: "date"` the underlying `.Pages` is already date-descending, so `desc` here gives oldest-first. With `sort_by: "title"`, `desc` gives Z-A. |
| `show_date` | `true` | Show date next to each post in the list |

Sort logic lives in `layouts/_default/list.html`.

## Creating a Blog Post

Create a new `.md` file in `content/posts/`:

```markdown
---
title: "Post Title"
date: 2026-03-15
description: "Brief description for SEO and post list."
tagline: "One short line for the homepage list."
tags: ["tag1", "tag2"]
toc: true
---

Post content here in standard Markdown.
```

### Front Matter Fields

| Field | Required | Description |
|-------|----------|-------------|
| `title` | Yes | Post title |
| `date` | Yes | Publish date (YYYY-MM-DD) |
| `description` | Yes | Short summary for meta tags and previews |
| `tagline` | Yes | One line under the title on the homepage, 80 characters at most so it never truncates on desktop. Keep it short and specific; the longer `description` stays for SEO. A missing or longer tagline fails the production build (`npm run build`, `npm run check` and CI); `hugo server` only warns and falls back to `description` |
| `tags` | No | Array of tag strings |
| `toc` | No | Side outline (default: `true`). Set `false` to hide the left-side TOC on desktop |
| `numbered_headings` | No | Set `true` to auto-number `h2`/`h3` headings (`1.`, `1.1.`, ...) in body and side outline |
| `math` | No | Set `true` to enable LaTeX math rendering via KaTeX |
| `seo_title` | No | Search-result `<title>` when it should differ from the voice-driven H1. Social cards and the H1 keep `title`. Aim for 50 to 60 characters with the query phrase first |
| `robots` | No | Set `"noindex, follow"` to keep a page out of the index and the sitemap (used on the `/posts/` section page) |
| `draft` | No | Set `true` to hide from production builds |
| `password_hash` | No | SHA-256 hex digest of post password. Shows a client-side password prompt; cached in localStorage per post slug |
| `social_image` | No | Absolute URL or site-relative image path that replaces the generated social preview card for this page |

### Code, Scripts, and Gists

Short snippets go inline in fenced code blocks. Anything a reader would copy whole (a script, an agent skill, a small server) goes into a **public GitHub gist**, one gist per piece, linked from the post with reference-style links (`[name][gist-name]`). Stage the files in `notes/gists/` first.

Neutralize every gist and every snippet before publishing:

- Use placeholder hosts (`jellyfin.example.com`), generic paths (`/srv/media`), and generic user names. No real hostnames, IPs, account names, tokens, or key file contents.
- Mark every value the reader must supply with a `FILL IN` comment in scripts, and with `[FILL ... HERE]` in agent skills and markdown.
- Scan the files for names, hostnames, IPs, emails, and tokens before creating the gist, and compile or test what can be tested.
- Gists are flat (no folders). Add a `README.md` that explains the layout and setup order, for example how to recreate a package directory.

With `gh` (it needs the `gist` scope): `gh gist create --public -d "description" README.md file1 file2`, update one file with `gh gist edit <id> -f <name> <path>`, and confirm what was uploaded with `gh api gists/<id> --jq '.files | keys'`. If your shell aliases `ls`, expand file lists with a glob or `command ls -1`, because a decorated listing uploads only the README.

### Social Preview Cards

Every public page receives an automatically generated 1200 by 630 PNG social preview card at build time. Hugo emits its URL through Open Graph and Twitter Card metadata. The card uses the light Solarized theme, the exact `~/abhipraya` header treatment from `.smallcap a`, the post date at the top right, page title, description, and `blog.abhipraya.dev` footer. Public regular posts select up to three local Markdown images, `figure` images, or Mermaid diagrams in body order for a bordered, tilted right-side visual rail. Three visuals use 16:9 crops, two use 4:3, one uses a square crop, and no eligible visual keeps the text full-width. Image crops prefer top for portrait sources, left for landscape sources, and center for square sources. Remote and failed sources are skipped with a build warning. The visual rail always reserves the right quarter, so title and description must remain in the left three quarters.

Private pages emit no social-preview metadata and receive `noindex, nofollow, noimageindex`.

Use `social_image` only when a post needs an intentional custom preview image. The normal generated card remains the default. Generated card files are written to `static/social/` during `npm run build`, including Cloudflare deployments, and are gitignored. Do not edit generated cards by hand.

## SEO and AEO

Technical SEO lives in the templates, so a new post needs only a good `title`, `description` (150 to 160 characters, answer-first), `tagline` (80 characters at most, shown on the homepage) and optional `seo_title`.

- **Title tag** (`baseof.html`): `seo_title` or `title`, plus ` | Daffa Abhipraya` only while the result stays under about 62 characters. The home title is `params.homeTitle`.
- **One H1 per page**: the `~/abhipraya` wordmark (`partials/site-brand.html`) is the H1 only on the home page. List, tag and post pages use their own title as the single H1.
- **Meta description**: front matter, else a generated sentence for tag and list pages, else the summary, else `params.description`.
- **Structured data** (`partials/structured-data.html`): a `@graph` per page type (`WebSite` and `Blog` on home, `ProfilePage` on `/about/`, `BlogPosting` on posts, `CollectionPage` elsewhere). The author and publisher reference the portfolio's `https://abhipraya.dev/#person` node, so the blog, portfolio, GitHub and LinkedIn resolve to one person. Every value must stay visible on the page (title, description, dates, tags, byline). Do not invent facts in `/about/`; they come from the portfolio.
- **Sitemap** (`layouts/sitemap.xml`): only canonical, indexable pages. Private pages, password posts, `robots: noindex` pages, the all-tags page and tag pages with fewer than two posts are left out, and those tag pages carry `noindex, follow`. The unused default `category` taxonomy is disabled in `hugo.toml`.
- **Images**: the render hook and `figure` shortcode add `width`, `height`, `loading="lazy"` and `decoding="async"` (read from the file by `partials/img-attrs.html`).
- **Byline and freshness**: each post shows `by Daffa Abhipraya` (links to `/about/`, `rel="author"`) and an `(updated ...)` date when `lastmod` differs from `date`. Bump `lastmod` only for real content changes.
- **`/llms.txt`** (`layouts/index.llms.txt`) lists public posts with their descriptions and is generated on every build.
- The LinkedIn profile is `https://www.linkedin.com/in/daffaabhipraya/`, the same URL the portfolio and GitHub use. Keep it identical everywhere.

## Portfolio Feed

Hugo generates `/feed.json` with the latest three public posts from `params.mainSections`, newest first. Drafts, future posts, hidden entries, private pages, and password-protected posts are excluded. It includes title, URL, publication date, plain-text description, and the same image URL as Open Graph, through `layouts/partials/social-image.html`. The portfolio fetches this feed in the visitor's browser on page load, so publishing a blog post requires no portfolio rebuild. Only `/feed.json` has public, credential-free CORS access in `static/_headers`; it contains already-public metadata and can be read by the portfolio, its subdomains, and previews. Existing cache revalidation applies.

## Private / Password-Protected Posts

Posts in `content/private/` are listed under `/private/` (linked in the nav menu) and protected by a per-post client-side password gate. This is a casual UX lock, not real security - the content is still in the HTML source.

To add a private post:
1. Create the `.md` file in `content/private/` with a `password_hash` field in front matter
2. Generate the hash: `echo -n "your-password" | shasum -a 256 | cut -d' ' -f1`
3. Paste the hex digest as the `password_hash` value

How it works: JS checks localStorage for `pw_<slug>`. If the cached hash matches the front matter hash, auto-unlock. Otherwise, prompt for password, SHA-256 hash it via Web Crypto API, compare, and cache on success.

## Images

Store images in `static/images/`. Reference in posts as:

```markdown
![Alt text](/images/my-image.png)
```

For post-specific images, use subdirectories: `static/images/post-slug/`.

### Image with Caption

Use Hugo's `figure` shortcode to add a subtitle/caption below an image:

```
{{</* figure src="/images/my-image.png" alt="Alt text" caption="Caption shown below the image." */>}}
```

The caption renders as italic muted text centered below the image.

### Combining Images Into One Figure

To place several images side by side as a single figure (e.g. a platform triptych), combine them into one file first with ImageMagick, then reference that one output:

```bash
magick a.png b.png c.png -resize x520 -background '#0b0e11' -splice 16x0 +append -chop 16x0 -border 16x16 out.png
```

Use `+append` (with `-splice`/`-chop`/`-border` for even gaps and padding all around). Avoid `montage`, which needs a font config that may be missing and errors out.

### Screenshots and Redaction

Capture screenshots at full resolution and keep the original capture outside the repo. Redact inside the image with a **pixel mosaic** (blocky pixelation), not a solid box and not a Gaussian blur. Only hide what is actually sensitive: real hostnames and URLs, the server's public IP, credentials and mail settings, usernames in login fields, tokens, and API keys. Do not hide harmless context such as an agent's contact name in a chat, movie titles in a media app, or a torrent client's torrent list.

Retina captures are 2x (a 1280 px wide view is a 2560 px PNG), so scale coordinates by 2. Pixelate a region with ImageMagick by shrinking it and scaling it back up (about 22 px blocks):

```bash
# region x1,y1 to x2,y2 on the 2x capture
w=$((x2-x1)); h=$((y2-y1))
magick in.png \( +clone -crop ${w}x${h}+${x1}+${y1} +repage -scale $((w/22))x$((h/22))! -scale ${w}x${h}! \) \
  -geometry +${x1}+${y1} -composite out.png
```

Open the result and check that the redacted text is unreadable before committing. After regenerating an image, hard refresh (`Cmd+Shift+R`) because the browser caches the old one. Never capture a page section that holds a secret in plain text (client secrets, API keys) at all.

### Automatic WebP Compression

Images are automatically converted to WebP on commit via a pre-commit hook. The flow:

1. Add a PNG/JPG to `static/images/` and `git add` it
2. On `git commit`, the pre-commit hook runs `cwebp` to create a WebP copy in `static/images/compressed/` (mirroring the subdirectory structure)
3. The WebP file is auto-staged into the same commit
4. Hugo render hooks (`render-image.html` and custom `figure.html` shortcode) transparently serve the WebP version at build time

Markdown source always references the original PNG path. Hugo rewrites it to WebP if the compressed version exists, otherwise falls back to the original.

**Setup (one-time, already done):** `git config core.hooksPath .githooks`

**Requires:** `cwebp` (`brew install webp`). If missing, the hook warns and skips (commit still proceeds).

**Bulk convert all images:** `bash scripts/convert-images.sh`

## LaTeX / Math

Enable math rendering by adding `math: true` to the post's front matter. KaTeX loads via CDN only on pages that need it.

### Syntax

- **Inline math:** `\(E = mc^2\)` renders inline with text
- **Block math (display):** Use `$$...$$` or `\[...\]` on its own line:

```markdown
$$
\int_0^\infty e^{-x}\, dx = 1
$$
```

### Notes

- Delimiters are handled by Hugo's Goldmark passthrough extension, so underscores and backslashes inside math are preserved correctly.
- KaTeX inherits Solarized text color and works in both light and dark mode.
- Do not use `$...$` for inline math (not enabled to avoid conflicts with literal dollar signs).

## Mermaid Diagrams

This blog supports Mermaid diagrams natively. Use fenced code blocks with the `mermaid` language tag:

````markdown
```mermaid
graph TD
    A[Start] --> B{Decision}
    B -->|Yes| C[Do thing]
    B -->|No| D[Stop]
```
````

### Supported Diagram Types

Flowchart, sequence, gitGraph, class, state, ER, pie, user journey, gantt — all work.

### Mermaid Theming

Colors are Solarized (matching `beautiful-mermaid` npm package). Theming is handled automatically via CSS variables + JS color derivation in `baseof.html` and `assets/js/mermaid-sketch.js`. Diagrams re-render on dark mode toggle. **Do not** hardcode colors in diagram source.

### Mermaid Sketch Look

Every diagram renders in a hand-drawn "sketch" look: soft Solarized tints, Shantell Sans labels, and rough.js outlines. Mermaid renders in its classic look first, then `sketchPass()` in `assets/js/mermaid-sketch.js` redraws each shape with rough.js, so flowchart, state, sequence, pie, xychart, sankey, and radar all share one style. Mermaid's built-in `handDrawn` look is not used because it only covers flowchart-style shapes. Diagram layout uses ELK (`layout: 'elk'` in `baseof.html`).

Tag nodes with a role class to tint them (untagged nodes stay neutral):

| Role | Use | Hue |
|------|-----|-----|
| `svc` | Service or process | blue |
| `out` | Output | cyan |
| `store` | Storage or config | green |
| `human` | Person | yellow |
| `gate` | Gate or boundary | orange |
| `ext` | External system | violet |

```mermaid
graph TD
    User["You"]:::human --> Gateway["Gateway"]:::gate
    Gateway --> Agent["Agent loop"]:::svc
```

State diagrams use `class Queued ext` instead. Roles carry no meaning on their own, so name the role in the label or surrounding text. Gotchas:

- ELK does not keep declaration order for nodes with no edges between them. A list that should read top to bottom needs invisible links: `A ~~~ B ~~~ C`.
- Roles are plain class names with no `classDef`. The tint rules live in `sketchTheme()`, never in diagram source.
- Mermaid's theme CSS beats SVG presentation attributes, so the rough.js paths (class `sk`) carry their paint inline and the tint rules skip them with `:not(.sk)`.
- Diagram text is Shantell Sans (Latin subset), so labels with other scripts fall back to Ubuntu.
- The sketch wiggle uses a fixed seed, so diagrams look identical on every load.

### Mermaid Render Check

`npm run check:mermaid` renders every ` ```mermaid ` block under `content/` with the installed mermaid-cli and fails with `file:line` plus Mermaid's error when a diagram does not render. CI runs it in `Verify`, so a broken diagram blocks previews and production. It also fails when a CDN pin in `layouts/_default/baseof.html` (`mermaid`, `@mermaid-js/layout-elk`, or `roughjs`) differs from the installed version. When upgrading `@mermaid-js/mermaid-cli`, update the pins to match. Chromium launches through `scripts/puppeteer-config.json` (`--no-sandbox`), shared with social-card rendering, because Ubuntu CI runners block the Chromium sandbox.

### Known Mermaid Syntax Issues

These cause render failures in the browser (the diagram just won't appear). The render check catches parse errors before deploy:

| Broken | Fix |
|--------|-----|
| `Type[]` in class diagrams | Use `List~Type~` |
| `Map~K,V~` (comma in generics) | Use `Map` or split types |
| `method() Type$` (static marker) | Remove `$` |
| Comma in method params `(a, b)` | Use `(a b)` or simplify |
| Complex class diagrams with many features | Keep it simple — use colon syntax (`Class : +field`) over curly brace blocks if having issues |
| `\n` in node labels | Use `<br>` inside quoted labels — `["line1<br>line2"]` |

## CSS / Theming

All styles live in `assets/css/main.css`. The Solarized palette is defined as CSS variables in `:root` (light) and `.dark-theme` (dark).

### Mermaid CSS Variables

Only 5 base + 8 pie variables per mode. All other Mermaid colors are derived in JS using `colorMix()` in `baseof.html`:

```
--mermaid-bg, --mermaid-fg, --mermaid-line, --mermaid-accent, --mermaid-muted
--mermaid-pie1 through --mermaid-pie8
```

Do not add extra `--mermaid-*` CSS variables — the JS derivation handles everything.

## Development

```bash
hugo server          # Dev server with LiveReload
hugo                 # Production build → public/
```

### Previewing on a Phone

To open a draft on a phone, run Hugo with the public base URL and start the Cloudflare tunnel with the `cf` shell function (it points `~/.cloudflared/config.yml` at a port and runs `cloudflared tunnel run my-tunnel`):

```bash
hugo server --port 1313 --bind 127.0.0.1 --baseURL https://mac.abhipraya.dev --appendPort=false --disableLiveReload
cf 1313
```

Anyone with the URL can read the draft while the tunnel runs, so stop it when you are done: stop `cloudflared`, then restart `hugo server --port 1313` without `--baseURL` so links and images resolve on `http://localhost:1313`. `cf` leaves the tunnel config on the last port, so the next `cf <port>` resets it.

`npm run check:mermaid` needs a local Chrome (`npx puppeteer browsers install chrome`). Without it the check fails locally with "Could not find Chrome"; CI still runs it in `Verify`.

### Known Dev Issues

**CSS disappears on hot reload** — Fixed by skipping CSS fingerprinting during `hugo server` (only fingerprints in production builds). If CSS still breaks, hard refresh (`Cmd+Shift+R`).

**Mermaid diagrams don't update on hot reload** — Mermaid renders once on page load. After editing diagram source, do a full page refresh.

## Build & Deploy

```bash
npm run build        # Generates social preview cards, then creates the minified production build
npm run check        # Runs the social-card, feed, Markdown negotiation, and Mermaid tests, the Mermaid render check, and the production build
npm run check:mermaid # Renders every Mermaid block under content/ and fails with file:line on any error
npm run preview      # Serves Worker Assets locally after a production build
npm run deploy:preview
npm run smoke:deployment -- https://example.workers.dev
```

Output goes to `public/`. Cloudflare Worker Assets serves this complete static directory with automatic trailing-slash handling and Hugo's `404.html` page. The only Worker code is `worker/index.js`, a thin wrapper that serves the static assets and answers `Accept: text/markdown` (see Markdown for Agents below); there is no server runtime. `wrangler.jsonc` owns the Worker name (`abhipraya-blog`), production custom domain (`blog.abhipraya.dev`), static-assets routing, and the preview environment. Do not edit deployment behavior in the Cloudflare dashboard when it can be represented in this file.

`wrangler.jsonc`, `static/_headers`, `.github/workflows/deploy-cloudflare.yml`, and `scripts/smoke-cloudflare-deployment.mjs` are the versioned deployment contract. Keep them aligned. `static/_headers` defaults mutable content to revalidation, makes CSS, JS, and fonts immutable for one year, caches images for one week with one day of stale-while-revalidate, and applies HSTS plus the safe security headers. Do not add a CSP, Rocket Loader, Auto Minify, or broad zone-level cache configuration without a separate compatibility audit for inline scripts, Mermaid, and KaTeX.

The normal release flow is GitHub Actions:

1. `Verify` runs on pull requests and `main`, tests social cards, renders every Mermaid diagram (`npm run check:mermaid`), builds with Hugo 0.163.3 extended, validates generated files, and uploads `public/` as the only deployable artifact.
2. Same-repository pull requests deploy and smoke-test `abhipraya-blog-pr-<number>`. Fork pull requests run verification only and receive no Cloudflare credentials.
3. A `main` push deploys the verified artifact through the `Production` GitHub environment and smoke-tests the production domain.
4. Closing a same-repository pull request deletes its preview Worker.

`main` is protected by a required pull request and the `Verify` check. Force-pushes and branch deletion are blocked. `npm run deploy:production` is an approved break-glass path only: run it from a clean, current `main` checkout and immediately run `npm run smoke:deployment -- https://blog.abhipraya.dev --production`.

Use scoped Cloudflare API tokens, never a Global API key. `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_PREVIEW_API_TOKEN` are repository secrets for previews; `CLOUDFLARE_PRODUCTION_API_TOKEN` belongs only in the `Production` environment. Never print, commit, or include these values in a pull request. Do not grant Cloudflare credentials to fork workflows.

`static/robots.txt` allows all crawlers and declares `Content-Signal: search=yes, ai-input=yes`; `ai-train` is deliberately omitted, which neither grants nor restricts it. Cloudflare Bot Fight Mode, AI-bot blocking, and managed robots.txt are off for the zone, so this file is the only crawler policy.

## Markdown for Agents

A request with `Accept: text/markdown` gets a Markdown version of the page, with `Content-Type: text/markdown`, `Vary: Accept` and an approximate `x-markdown-tokens` count. Browsers and `*/*` clients still get HTML. The zone is on the Cloudflare Free plan, which does not include Cloudflare's own Markdown for Agents feature, so this is done in the repo instead.

- Hugo emits an `index.md` next to every page through the `Markdown` output format in `hugo.toml`. `layouts/_default/single.md` builds it from the page's raw Markdown: front matter fields become a short header, `figure` shortcodes become Markdown images, `ref` shortcodes become absolute links, and any other shortcode is dropped. Add a rule to `single.md` when a post uses a new shortcode.
- Password-protected posts (`password_hash`) emit only a stub, so their body never appears as plain Markdown.
- `worker/index.js` runs first for page routes (`run_worker_first` in `wrangler.jsonc` skips `/css`, `/js`, `/fonts`, `/images` and `/social`) and maps `/posts/x/` to `/posts/x/index.md`. The matching logic lives in `worker/negotiate.js` and is covered by `npm run test:markdown`.
- The Worker also sends `/posts/` (Hugo's automatic section list) to `/` with a 301, because the home page already lists every post and the nav links there. The rules live in `worker/redirects.js`, covered by `npm run test:markdown`, and the smoke test checks the redirect.
- Worker requests count against the free plan's 100,000 daily invocations, which is far above this site's traffic.
- `scripts/smoke-cloudflare-deployment.mjs` checks the negotiation on every preview and production deploy.

Cloudflare Web Analytics is enabled for `blog.abhipraya.dev` through the first-party beacon in `layouts/_default/baseof.html`. The Worker custom domain is not a Cloudflare zone website, so Cloudflare requires its manual snippet rather than automatic setup. The hostname guard must remain exact: `blog.abhipraya.dev` loads the beacon, while `workers.dev` preview URLs do not. Do not add third-party analytics or another beacon. After a change, verify the production page requests the beacon and confirm dashboard data for visitors, page views, referrers, page-load data, and Core Web Vitals.

The former Vercel project, configuration, and Git integration were intentionally removed on 2026-07-30. There is no rollback service to preserve. Do not recreate Vercel configuration unless a future migration is explicitly approved.

## Publishing a Post

`main` only takes pull requests, so a new post follows this flow:

1. Branch from the current remote main: `git switch -c <branch> origin/main`.
2. Check the front matter: a `description` of 150 to 160 characters and a `tagline` of 80 characters or fewer. The tagline is the homepage line, so make it say what the post is about, not restate the title. `npm run check` fails without one.
3. Commit the post and its images. The pre-commit hook adds the WebP copies to the same commit. Use a capitalized imperative commit message (see below), and push with `git push -u origin <branch>`.
4. Open a real (non-draft) PR. Describe the problem the post solves, then the post, and end with the model and harness that wrote it.
5. Wait for `Verify` and for CodeRabbit. Treat each CodeRabbit comment as a claim: check it against the post, the code it links, and the running system, fix the valid ones, and reply with the commit SHA before resolving the thread. A comment about a linked gist means fixing the gist, not only the post. Reply text must avoid double quotes if it goes through the review helper script.
6. Squash merge (`gh pr merge --squash --delete-branch`) once `Verify` passes and no thread is open, then confirm the production deploy on `main` finished and the live URL returns 200.

## Commit Messages

Use **capitalized imperative sentences** with no prefix/scope. Start with a verb.

```
Add dark mode toggle to navbar
Fix table overflow on mobile viewports
Update PPL blog for Sprint 2 Week 1
Remove unused CSS variables
```

Do NOT use conventional commit prefixes (`fix:`, `feat(scope):`, `test:`, etc.).

## Writing Style

When writing blog post content:

- **No em dashes** (`—`). Use a regular hyphen (`-`), comma, or restructure the sentence instead.
- **No emoji**. None. Not in titles, not in body text, not anywhere.
- **Humanized, conversational voice.** Write like a person talking, not a report. Avoid AI tells: formal openers ("It is important to note", "What matters is"), abstract concluders ("Ultimately", "In conclusion"), and hedge phrases. Be concrete and specific over generic.
- **Run a humanizer pass before the PR.** Edit the finished post once for AI tells (staged contrasts, one-line closers, decorative bold, triads) without touching code blocks, commands, links, or front matter. Headings stay Title Case to match the other posts.
- **Name the agent plainly.** The agent is Yanto on Hermes Agent and is already public on this blog, so he can be named. Real hostnames, IPs, and account names still never appear.
- **On-ramp then depth** (technical posts). Lead each technical beat with one plain-English sentence (what it is, why it matters) before the detail, so a non-technical reader stays with you and a technical reader still gets the substance.

## Privacy: Before Publishing a Personal Post

Posts here go out under a real-name byline, so nothing in them is anonymous. Before publishing anything personal, scan for and make a conscious call on each:

- Home or precise location (neighborhood, address).
- Real names of non-public people (partner, friends, clients). Generalize to roles instead.
- Internal hostnames, URLs, or reachable endpoints (attack surface).
- Financial holdings, positions, or account identifiers.
- **Screenshots**: check for usernames, phone numbers, IDs, message text, and dashboard session previews. Redact inside the image with a pixel mosaic (see Screenshots and Redaction), the alt text and caption do not hide pixels. Do not over-redact: contact names of agents, media titles, and torrent lists are fine.

## Do NOT

- Edit files inside `themes/archie-solarized/` — override in `layouts/` and `assets/` instead
- Add `--mermaid-*` CSS variables beyond the 13 defined (5 base + 8 pie per mode)
- Use `Permalink` for CSS links in templates — use `RelPermalink` (avoids absolute URL issues)
- Hardcode hex colors in Mermaid diagram source — let the theme handle it
- Use em dashes (`—`) in post content — ever
- Use emoji in post content — ever
- Put images directly in `static/images/compressed/` — that directory is auto-generated by the pre-commit hook
