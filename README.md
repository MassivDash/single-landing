# Single landing page

The public landing page for [Single](https://github.com/MassivDash/single), live at **https://single.spaceout.pl**.

**Audience:** people who ask AI agents for reports and documents (project managers, directors, analysts) and the developers who support them. The page explains why one big HTML file is a costly way to work, how Single keeps the source in small tested files and still ships one self-contained HTML file, and how to start a project with `npm create single@latest`. It is built with Single itself: `dist/index.html` is the whole site.

The look is the spaceout.pl house style (the `spaceout-ui` agent skill): paper white and ink black, Helvetica headings, light Open Sans text, and colour only from the cover's orange bar. Tokens live in `src/styles.css`.

To publish, run `npm run verify` and upload these to the web root of `single.spaceout.pl`:

- `dist/index.html`: the page.
- `extras/og-image.png`: the 1200×630 link-preview image (`og:image`). A page can't inline it: crawlers fetch it from its own URL. Its source is `extras/og-image.html`, with render steps at the top.
- `extras/robots.txt` and `extras/sitemap.xml`: crawler hints. Update `<lastmod>` in the sitemap when the content changes.

`npm run rsync:site` uploads all four over SSH to `domains/single.spaceout.pl/public_html/` on the mydevil.net host. It deletes anything else in that folder and skips `extras/og-image.html` (the image's source). It uploads whatever is in `dist/` now, so run `npm run verify` first.

## Under the hood

Working on this repo, as an agent or a human? Read [AGENTS.md](AGENTS.md) first: its workflow is mandatory.

| Concern         | Tool                                                                   |
| --------------- | ---------------------------------------------------------------------- |
| Types           | TypeScript 7 (`tsc --noEmit`, strictest flags)                         |
| CSS             | Tailwind CSS v4 (scans only `index.html` + `src/`)                     |
| Bundle          | Vite 8 → `scripts/lib/single-file.ts` inlines everything into one file |
| Critical CSS    | beasties picks rules used by the static shell → `<style>` in `<head>`  |
| Lint and format | Biome                                                                  |
| Unit tests      | Vitest + happy-dom, coverage ≥ 80% per file enforced                   |
| Duplication     | jscpd (`.jscpd.json`), any clone fails the check                       |
| Build gate      | `scripts/check-dist.ts`: single file, no external refs; size warnings  |
| Git hooks       | simple-git-hooks: pre-commit = `check`, pre-push = `verify`            |

## Use

```bash
nvm use            # Node 24 (see .nvmrc; engine-strict is on)
npm install        # also installs the git hooks
npm run dev        # dev server with HMR
npm run verify     # typecheck + lint + test + build + dist gate
```

The output is `dist/index.html`. Open it from disk, email it, put it on any static host.

## Scripts

| Script                             | Does                                                                         |
| ---------------------------------- | ---------------------------------------------------------------------------- |
| `dev`                              | Vite dev server                                                              |
| `build`                            | `vite build` to `.build/`, then `scripts/bundle.ts` writes `dist/index.html` |
| `typecheck` / `lint` / `format`    | tsc, Biome check, Biome fix                                                  |
| `test` / `test:watch` / `coverage` | Vitest (`test` and `coverage` enforce the 80% thresholds)                    |
| `dupes`                            | jscpd duplicate-code check                                                   |
| `check`                            | typecheck + lint + dupes + test with coverage (**pre-commit**)               |
| `check:dist`                       | dist gate with size report                                                   |
| `verify`                           | check + build + dist gate (**pre-push**)                                     |

Skip hooks in an emergency with `SKIP_SIMPLE_GIT_HOOKS=1 git commit ...`.

## How the single file is laid out

```html
<head>
  <style>/* critical CSS: rules used by the static markup in index.html */</style>
</head>
<body>
  <!-- static shell: paints immediately from the critical CSS -->
  <style>/* full stylesheet */</style>
  <script type="module">/* app bundle, runs after parsing */</script>
</body>
```

- **Put above-the-fold markup in `index.html`**, not in JS. Critical CSS is computed from that static HTML; JS-rendered markup is styled by the full sheet, which is always parsed before the module script runs, so there is no flash of unstyled content.
- The end-of-body sheet is the **full** sheet on purpose. Splitting one `@layer` across two sheets changes rule order inside it (`p-4` could beat `md:p-8`). The duplicate costs about 150 B gzipped.
- beasties' own "remaining CSS" output drops rules nested in `@layer`/`@media` (all of Tailwind v4), so `scripts/lib/critical.ts` does the split itself and is unit-tested.
- `CRITICAL=0 npm run build` turns the split off and puts all CSS in `<head>`.
- **Only used CSS ships.** Tailwind generates only the utilities you use. The build then drops its reset rules for HTML elements that appear nowhere in the shipped HTML or JS (tables, forms, `<abbr>`…), and internal CSS variables that nothing reads (`scripts/lib/purge.ts`). Unparseable selectors are always kept.

## Images

Attach images and they end up inside the one file. Put them in `src/assets/`, then reference them from `index.html` (`<img src="./src/assets/chart.webp" alt="…">`) or import them in code (`import chart from './assets/chart.webp'`). The build turns every one into a base64 `data:` URI. Compress first (WebP for photos, SVG for logos), always add `alt` text, and don't use images as CSS backgrounds: they'd be embedded twice. The full rules are in [AGENTS.md](AGENTS.md#images).

## Budgets

Single files are shared by email and Teams, not served from a website, so size budgets are **targets, not limits**: going over one prints a warning, and the build still passes. A report can be as big as its content needs. The targets keep agents honest about every byte. They're in `package.json` → `budget`:

- **Code:** 14 kB gzipped for the code (HTML, CSS, JS). A page that size fits in the first TCP round trip (initial congestion window of 10 packets), so it opens instantly.
- **Critical CSS:** 16 kB uncompressed (the `<head>` part); Tailwind's fixed base is about 6.5 kB of any styled page.
- **Images:** 300 kB per image and 1 MB in total (inlined size), measured separately so a photo doesn't eat the code target.
- **Email:** above 20 MB the build warns that many email systems reject attachments that big. Share it through Teams, OneDrive or SharePoint instead.

The gate **fails** only when the file wouldn't work on its own: an external resource sneaks in, a classic `<script>` blocks rendering in `<head>`, the critical CSS is missing, or `dist/` holds more than one file. Metadata the browser never fetches may hold absolute URLs: `<link rel=canonical>`, `<meta>` tags (Open Graph, Twitter) and JSON-LD (`<script type="application/ld+json">`, a data block, not a script).

## Conventions

- Logic goes in pure functions (`src/lib/*`, `scripts/lib/*`) with `*.test.ts` next to them; content goes in `src/data/*`; UI is one small module per section in `src/sections/*`; `src/app.ts` and the CLIs (`scripts/*.ts`) only wire things together. Full layering rules are in [AGENTS.md](AGENTS.md).
- Imports use explicit `.ts` extensions (`erasableSyntaxOnly`: the build scripts run directly on Node with type stripping, no compiler step).
- Images go in `src/assets/` and are inlined as base64 `data:` URIs: see [Images](#images).
- No `public/` folder: anything there would be a second file.

## License

[MIT](LICENSE)
