# Vision board

One page for every project: what's built, what's left, what needs testing, and ideas.

**Site:** https://adityatakuli.github.io/vision-board/

## Add or change a project

Each project is one plain Markdown file in [`projects/`](projects/). Edit it in any editor,
or click **Edit** on the site to change it on GitHub. **Add a project** on the site opens a new
file with the template filled in, and [`TEMPLATE.md`](TEMPLATE.md) shows the same thing. After a
push, the site updates within a minute or two.

```markdown
# Project name

What this project should become.

Link: https://github.com/you/project
Version: 0.1.0

## Built
- Something that works — an optional note after a dash

## Left
- [ ] The next feature

## Testing needed
- [ ] What still needs checking

## Suggestions
- An idea (Claude)

## Notes
- Anything else
```

- The sections are recognised by name: **Built** (or Done), **Left** (or To do, Next),
  **Testing needed**, **Suggestions** (or Ideas) and **Notes**. Any other `##` section is shown
  as written.
- `### Headings` inside a section group its points. Under Built, use them for releases, like
  `### 1.2.0 · 3 Jan 2027 · What came with it`.
- `- [ ]` is open and `- [x]` is done. A ticked point under Left counts as built.
- Progress is built ÷ (built + left). Testing and suggestions are counted on their own.
- A point ending in `(Claude)` is marked as Claude's suggestion.
- Files whose names start with `_` are drafts and are not shown.

## Look at it on this computer

```
python3 -m http.server 8960
```

Then open http://127.0.0.1:8960/. Nothing to install.
