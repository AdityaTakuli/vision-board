# Vision board

One page for every project: what's built, what's left, what needs testing, and ideas.

**Site:** https://adityatakuli.github.io/vision-board/

## Add or change a project

**On the site:** click **Edit**. Then:

- click a square to tick a point, or tick it again to untick it;
- click **×** to remove a point (its sub-points go with it);
- click **+ add** under a list, type, and press Enter (keep typing to add more; Esc stops);
- **+ New project** makes a new file with every section, and **Delete** removes a project.

Changes are saved to this repository a moment later, as commits, and **Undo** (or Ctrl+Z) takes
the last one back. Only the lines you change are touched; the rest of the file stays as written.
The public page updates about a minute after each change.

The first time, the site asks for a GitHub token, since a static page can't sign in to GitHub
by itself. [Make a fine-grained token](https://github.com/settings/personal-access-tokens/new)
with access to **only this repository** and **Contents: Read and write**, nothing else. It is
kept in the browser (for the tab, unless you tick *Remember it on this device*) and sent only
to api.github.com. **Forget the GitHub token on this device**, at the bottom of the page,
removes it.

**In a text editor:** each project is one plain Markdown file in [`projects/`](projects/). Edit
it, commit and push; [`TEMPLATE.md`](TEMPLATE.md) shows the format:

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
