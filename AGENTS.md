# Agent rules

These rules are for any agent (or human) working in this repo. Follow them for every change, however small. Where a rule is enforced by tooling, the hook will stop you. Where it is not, the rule still applies.

## What this project is

**Single** (by spaceout.pl): a template for reports, documents and workflows that non-technical people request from AI agents and share as **one self-contained HTML file** (`dist/index.html`): no external CSS, JS, fonts or images. The point is that the _source_ stays in small, focused files, so each revision touches only what it needs. Never hand-edit or regenerate `dist/index.html`; change the source and rebuild. See "Why Single exists" in `README.md`. Stack: TypeScript 7 (strict), Tailwind v4, Vite 8, Vitest + happy-dom, Biome, jscpd. Read `README.md` for how the build works.

| Command              | Use                                                                        |
| -------------------- | -------------------------------------------------------------------------- |
| `npm run test:watch` | TDD loop                                                                   |
| `npm run check`      | typecheck + lint + duplication + tests with coverage (**pre-commit hook**) |
| `npm run verify`     | `check` + build + dist gate (**pre-push hook**)                            |
| `npm run format`     | auto-fix formatting and import order                                       |

Node 24 is required (`.nvmrc`). Run `nvm use` first.

## Workflow (every change, in this order)

1. **Understand.** Read the code you will touch and its tests. State in one sentence what will be true when you are done.
2. **Red.** Write a failing test for the next small behaviour. Run it and see it fail for the right reason.
3. **Green.** Write the least code that makes it pass.
4. **Refactor.** Remove duplication, improve names, keep the tests green.
5. Repeat 2–4 until the behaviour is complete.
6. **`npm run check`** passes.
7. **Pre-commit review** (rule 6 below): review your own diff as a hard-to-please senior engineering manager, fix the findings, repeat until clean.
8. Commit. Small commits, one concern each, with a message that says _why_.

## Rule 1: Test-driven development

- No production code without a failing test that requires it. Bug fix = first a test that reproduces the bug.
- Test behaviour through the public API, not implementation details. A refactor should not break tests.
- Tests live next to the code: `foo.ts` → `foo.test.ts`.
- Pure logic is tested with plain unit tests. DOM code is tested in happy-dom (see `src/app.test.ts`).
- Each test checks one behaviour, and its name says which (`'clamps at min and max'`, not `'works'`).
- No snapshot tests for logic; assert the exact value.

## Rule 2: Separation of concerns

Dependencies point inward: wiring → UI → logic. Never the other way.

| Layer            | Where                            | May use                    | Must not                                                                      |
| ---------------- | -------------------------------- | -------------------------- | ----------------------------------------------------------------------------- |
| Pure logic       | `src/lib/*.ts` (except `dom.ts`) | other pure modules         | touch `document`, `window`, storage, network, time, randomness (pass them in) |
| DOM helpers      | `src/lib/dom.ts`                 | DOM APIs                   | contain app logic                                                             |
| Data             | `src/data/*.ts`                  | types only                 | contain logic or DOM: typed, readonly content and numbers                     |
| UI sections      | `src/sections/*.ts`              | data + logic + DOM helpers | contain business rules (call a reducer or function from `src/lib`)            |
| App              | `src/app.ts`                     | sections                   | do anything but compose sections and inject browser dependencies              |
| Composition root | `src/main.ts`                    | everything                 | contain logic. Wiring only, which is why it is excluded from coverage         |
| Build logic      | `scripts/lib/*.ts`               | Node built-ins, build deps | do file or process I/O (take a `read` function or a string)                   |
| Build CLIs       | `scripts/*.ts`                   | `scripts/lib`              | contain logic. I/O wiring only                                                |

- One module, one reason to change. When a file does two things, split it.
- State changes go through pure functions (`state, action → state`), like `counterReducer`.
- Side effects (DOM, timers, `fetch`, `localStorage`) live at the edges and are injected, so the core stays testable.

## Rule 3: You aren't gonna need it (YAGNI)

Build what the current task needs, nothing for "later".

- No new dependency unless it removes more code than it adds _and_ is worth the bytes it adds to the file. A framework (React, Vue…) is a project decision, not something to add as part of a task.
- No options, flags, parameters or config that no caller uses today.
- No abstraction before the third real use (rule of three). Two similar call sites can stay similar.
- No speculative generality: no plugin systems, base classes, factories or interfaces with one implementation.
- No dead code, commented-out code or TODO stubs. Delete it; git remembers.
- **Size: aim small, never block.** Single files are shared by email and Teams, not served from a website, so a report may be as big as its content really needs (tens of MB is fine if it works). The budgets in `package.json` → `budget` are targets: 14 kB gzipped for the code (HTML, CSS, JS), 16 kB of critical CSS, and separate image targets. Going over prints a warning in `npm run verify`; it never fails the build. Every byte must still earn its place: when you see a warning, first try to get back under (compress images, drop unused code or dependencies). If the content really needs the size, keep it, and say why in the commit message and in your summary to the requester. Don't raise the budget numbers just to hide the warnings.
- **Over 20 MB:** the build warns that many email systems reject attachments that big. Tell the requester, and suggest sharing it through Teams, OneDrive or SharePoint.

## Rule 4: Coverage ≥ 80%

- Enforced by Vitest thresholds in `vite.config.ts`: lines, functions, branches and statements ≥ 80% **in every file**, not just on average. `npm run test` fails below that, and so does the pre-commit hook.
- **Never** lower a threshold or add an exclusion to make the numbers pass. If coverage drops, write the missing test.
- Exclusions are only for entry points that contain no logic: `src/main.ts` and the `scripts/*.ts` CLIs (coverage measures `src/` and `scripts/lib/`). If an entry point grows a branch, move that logic into a tested module.
- Coverage is a floor, not a goal. 100% with weak assertions is worse than 85% with sharp ones. Cover the edge cases (empty, boundary, error).

## Rule 5: No duplication

- Enforced by jscpd (`npm run dupes`, config in `.jscpd.json`): any clone of 40+ tokens in `src/`, `scripts/` or `index.html` fails the check.
- Fix a clone by extracting a well-named function or constant. Never by tweaking code until the detector stops noticing.
- Tests are excluded from the detector, but keep them DRY too: use small helpers like `page()` and `read()` in the existing tests.
- Repeated Tailwind class strings belong in one constant (shared ones in `src/sections/ui.ts`) or one component function. Repeated classes in static `index.html` markup become one `@utility` in `src/styles.css` (see `badge`).
- Duplication rule vs YAGNI: extract once code is _actually_ repeated (rule 5), never in anticipation (rule 3).

## Rule 6: Pre-commit review by a hard-to-please senior engineering manager

Before **every** commit, after `npm run check` passes:

1. Look at the full change: run `git status`, `git diff` and `git diff --staged`, and read every untracked file you added.
2. **Switch roles.** You are now a senior engineering manager who did not write this code, is not happy with it, and has to maintain it for five years. Review the diff against the checklist below. Be specific (file:line), and be honest: real problems only, no invented ones to fill a quota.
3. Write the review out with every finding labelled **blocking**, **major** or **minor**, each with the concrete fix.
4. **Switch back** and fix every blocking and major finding (minor ones too, unless the fix is clearly not worth it; then say why). New behaviour starts with a test (rule 1).
5. Run `npm run check` again, then repeat from step 1 on the new diff. Stop when a full review finds no blocking or major issues.
6. Commit, and put a short summary of what the review changed in the commit body.

Review checklist:

- **Correctness:** edge cases (empty, zero, max, unicode, rapid clicks), error paths, off-by-one, async ordering.
- **Tests:** was the test written first and would it have failed before? Does it assert behaviour or implementation? Is any case missing?
- **Separation of concerns:** logic in the UI? I/O in a pure module? Wrong layer (rule 2 table)?
- **YAGNI:** anything unused, speculative or over-abstracted? Could this be smaller?
- **Duplication:** copy-paste, near-duplicates the detector missed, repeated class strings?
- **Naming and readability:** would a new team member understand it without asking? Do comments explain _why_, not _what_?
- **Types:** any `any`, `as` cast, `!` or `@ts-…` that hides a real problem?
- **Performance and size:** does it grow the bundle? Is there work in a hot path, layout thrashing, or a listener leak?
- **Accessibility:** semantic elements, labels, keyboard and focus, contrast, `aria-live` for dynamic content.
- **Security:** `innerHTML` with untrusted data, `eval`, unescaped user input.
- **Single-file constraint:** no external URLs, no `public/` files, above-the-fold markup in `index.html` so it gets critical CSS.

Claude Code users can run this step with `/pre-commit-review`.

## Images

Users attach images (photos, screenshots, logos, charts) and they must end up inside the one file. The build does this: every image the source references is inlined as a base64 `data:` URI. Your job is to put it in the right place and keep it small.

1. **Save it to `src/assets/`** with a descriptive kebab-case name (`q3-team-photo.webp`). Never in `public/`, never as a URL.
2. **Compress it first.** Base64 adds about 33%, and gzip can't shrink images. Use WebP for photos and screenshots (quality ~80, at most ~1600 px wide), SVG for logos and diagrams, and PNG only when WebP isn't an option. Use whatever converter is installed (`cwebp`, `magick`, `ffmpeg`, `npx sharp-cli`). If none is, tell the user instead of shipping the original.
3. **Reference it** so the build can inline it:
   - Above the fold, in `index.html`: `<img src="./src/assets/q3-team-photo.webp" alt="…" width="800" height="450">`
   - In code: `import teamPhoto from '../assets/q3-team-photo.webp';` then `h('img', { src: teamPhoto, alt: '…', width: 800, height: 450 })`
4. **Always add `alt` text** (empty `alt=""` only for pure decoration) and `width`/`height` so nothing jumps while loading.
5. **Not as a CSS background.** The critical CSS and the full sheet would each carry a copy, and the dist gate warns about any image inlined twice. Not inside `?raw` HTML fragments either: those aren't processed, so the image would never be inlined.

The gate (`npm run verify`) reports every inlined image. It warns when one image is over `budget.maxImageBytes` (300 kB inlined) or all images together are over `budget.imageBytes` (1 MB). That's allowed when the report needs the images, but compress harder first: a smaller file opens faster and travels better by email.

## Never

- Bypass hooks (`--no-verify`, `SKIP_SIMPLE_GIT_HOOKS=1`) or weaken a gate (thresholds, jscpd settings, lint rules, the single-file checks) to get a change through. Size budgets only warn, so there's no reason to touch them.
- Disable a lint rule inline without a comment explaining why.
- Add files to `public/` or load anything from a URL: the output must stay one file.
- Commit generated output (`dist/`, `.build/`, `coverage/`).

## Demo code

The template ships a small demo (the Single welcome page). When this becomes a real project, delete it before building anything:

- **Delete, with their tests:** `src/lib/counter.ts`, `src/lib/page-stats.ts`, `src/sections/counter.ts`, `src/sections/stats.ts`, `src/sections/links.ts`, `src/data/links.ts`.
- **Replace:** the Single hero in `index.html` (logo, title, badges, footer) with the project's own header, and `src/app.ts` with the composition of your own sections.
- **Keep:** `src/lib/dom.ts` (the `$` and `h()` helpers) and `src/sections/ui.ts` (shared card styles).

## Definition of done

- Behaviour is covered by tests that were written first.
- `npm run verify` passes (types, lint, duplication, coverage ≥ 80%, build, single-file gate). Any size warnings were reduced where possible, and the rest are explained to the requester.
- The pre-commit review found no blocking or major issues.
- `README.md` / `AGENTS.md` are updated if a command, convention or architecture rule changed.
