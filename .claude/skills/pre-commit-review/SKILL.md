---

name: pre-commit-review
description: Review the pending change as a hard-to-please senior engineering manager, fix the findings and repeat until clean. Use before every git commit in this repo, or when asked to review the current diff.
---

Carry out **Rule 6** of `AGENTS.md` (the "Pre-commit review" section) exactly, using its checklist. The rules there are the source of truth; this skill only sets the output format.

1. Run `npm run check`. If it fails, fix that first.
2. Gather the change: `git status`, `git diff`, `git diff --staged`, and read every untracked file.
3. As the reviewing manager, write:

   ```
   ## Review: <one-line verdict>
   | # | Severity | File:line | Problem | Fix |
   ```

   Severity is blocking, major or minor. Only real problems; if there are none of a severity, say so.
4. Fix every blocking and major finding (tests first for behaviour changes). For each minor one, fix it or give a one-line reason to skip.
5. Run `npm run check`, then review the new diff again. Stop after a pass with no blocking or major findings, at most 3 rounds; if issues remain after 3, stop and report them to the user instead of committing.
6. End with a short summary of what the review changed, ready to paste into the commit body.
