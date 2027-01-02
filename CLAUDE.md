# Vision board: notes for Claude

This repo is the owner's vision board: one Markdown file per project in `projects/`, shown together
on GitHub Pages (https://adityatakuli.github.io/vision-board/). README.md describes the file format.

The plan is to move this folder, together with every project, into one parent folder, so that a
Claude session there can see everything and keep the board current.

## Keeping a project's file current

- When a feature ships, move it from **Left** to **Built**, under that release's `### version ·
  date · headline` heading (newest release first). Update `Version:`.
- Add newly planned work to **Left** as `- [ ]`, and anything that still needs checking to
  **Testing needed**.
- Add your own ideas only under **Suggestions**, each ending in `(Claude)`. Don't present your
  ideas as the owner's plans.
- When the owner dictates a note, put it under **Notes** in their words.
- Never delete or reword the owner's points without asking. Moving a point between sections when
  its state changes is fine.
- Write only what you have checked: in the project's code, its release notes or its git history.
- One file per project, named after it (`projects/flowlabs.md`). Keep the same section names so
  the page counts them.

## Edits made on the site

The owner also edits the board from the page (Edit: tick, add, remove), which commits straight to
`main` through the GitHub API. So `git pull` before changing a project file, and expect commits
like `FlowLabs: ticked “…”` in the history. Those are the owner's own changes: keep them.

## Publishing

The workflow in `.github/workflows/pages.yml` publishes every push to `main`.

Since 1 Jan 2027 the owner has project pages updated automatically: after work in a project, a hook
on their computer (`~/.claude/aries/board.py`) writes that project's page, checks it for secrets and
for changes to the owner's points, then commits and pushes it. By hand, use `/board`, which goes
through the same checks. For anything else in this repo (the page's code, this file), commit, then
ask before pushing unless the owner has already said to push.

## Learned rules

- In `app.js`, after every `await` in a load, check that the result is still wanted before writing to
  `state`: the page may be locked, or hold newer copies or new edits. A late load has replaced the
  copies needed for saving. (2027-01-01)
- When a view can be left and reopened without a reload, or what it shows is deleted, reset its
  buttons, address and loading state, and try it while the next load is slow. Old ones have stayed
  behind. (2027-01-01)
- Keep each project's `#p-` address unique, and never let a new file take an existing one: a project
  opens alone by its address, and different file names can shorten to the same one. (2027-01-01)
- Check layout changes from 320 px up, while editing too: editing shows more header buttons, which
  have overflowed at widths where reading fitted. (2027-01-01)
- A new file the site needs must also be copied in `.github/workflows/pages.yml`: the deploy takes
  only `index.html`, `app.js`, `style.css` and `projects/*.md`. (2027-01-01)
