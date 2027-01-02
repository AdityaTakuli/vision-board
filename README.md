# Vision board

One page for every project: what's built, what's left, what needs testing, and ideas.

**Site:** https://adityatakuli.github.io/vision-board/

Sign in, and home shows a small square tile for each project: its name, how much of it is built and
how many points are left. Choose one to open that project alone; **All projects**, or Back, returns
to the tiles. Each project has its own address (`#p-` and its file name), so it can be bookmarked.
The search looks through every project, from either place.

## The sign-in

The page asks for an ID and a password before it loads or shows any project. It remembers you until
the tab is closed, or on that device if you tick *Remember me on this device*. **Sign out** locks it
again in every open tab. It saves your last changes first; if it can't, it says so and stays open.

**What it doesn't do:** it isn't real protection. The site and this repository are public, so anyone
can still read the project files at their own addresses (like `projects/flowlabs.md`) and on
GitHub. The sign-in only keeps the page itself closed. Don't write anything secret in a project.

It is also separate from the GitHub token that **Edit** asks for, which is still needed to change
anything. Sign out forgets a token kept for the tab, but not one you chose to remember on the device.

**To change the ID or password**, paste this in a terminal, in this folder. It needs only python3,
asks for both, and sets the new lock in `index.html`:

```sh
python3 -c '
import getpass, hashlib, pathlib, re, secrets, sys
page = pathlib.Path("index.html")
html = page.read_text("utf-8")
user = input("ID: ").strip().lower()
password = getpass.getpass("Password (it stays hidden): ")
if not user or not password or getpass.getpass("Password again: ") != password:
    sys.exit("Left empty, or not the same twice. Nothing was changed.")
salt = secrets.token_bytes(16)
key = hashlib.pbkdf2_hmac("sha256", f"{user}:{password}".encode(), salt, 600000)
lock = f"pbkdf2-sha256$600000${salt.hex()}${key.hex()}"
html, found = re.subn("(vision-board-lock. content=.)[^>]*(.>)", lambda m: m[1] + lock + m[2], html)
if not found:
    sys.exit("index.html has no vision-board-lock tag. Put it back in the <head>, then run this again.")
page.write_text(html, "utf-8")
print("Done. The new lock is", lock)
'
```

Then commit `index.html` and push. Once the site has updated, every device is asked for the new
password the next time it loads the page.

- The password itself is never saved: `index.html` only gets a salted hash of it, in the tag
  `<meta name="vision-board-lock" content="…">`. Anyone can see that hash and try guesses against
  it, so use a long password that you use nowhere else.
- Capitals and spaces around the ID don't matter. In the password, everything does.
- Delete that tag and the page is open to everyone, with no sign-in.

## Add or change a project

**On the site:** click **Edit** and open a project. Then:

- click a square to tick a point, or tick it again to untick it;
- click **×** to remove a point (its sub-points go with it);
- click **+ add** under a list, type, and press Enter (keep typing to add more; Esc stops);
- **+ New project** makes a new file with every section and opens it, and **Delete** removes the
  project you have open.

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

Then open http://127.0.0.1:8960/. Nothing to install. The sign-in works at that address, but not
from another device over plain `http://`: browsers can only check the password on https or on the
computer itself.
