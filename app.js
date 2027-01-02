"use strict";
/* Vision board: every projects/*.md file as a page of a notebook, chosen from a tile for each.
 *
 * A project file is plain Markdown, written like a note:
 *   # Name, a paragraph about it, optional "Key: value" lines (Link, Site, Version, Updated),
 *   then ## sections. Built, Left, Testing needed, Suggestions and Notes are understood;
 *   any other section is shown as written. "- [ ]" is open, "- [x]" is done, "- " is a plain point.
 *
 * The address says what shows: #p-<file name> is that project, anything else is home, with the tiles.
 * A search looks through every project, over whichever of the two is open.
 *
 * With a vision-board-lock tag in index.html, the page asks for an id and password before it loads or
 * shows anything. That only keeps this page closed: the site and its repository are public, so the
 * project files can still be read at their own addresses and on GitHub.
 *
 * Editing is separate. The owner can click Edit and, with a GitHub token that may write to this
 * repository, add, tick and remove points; each batch of changes is saved as one commit.
 * Changes are made to the file's lines, so the rest of the file stays exactly as it was written.
 */

const KINDS = {
  left: { name: "Left", order: 0 },
  testing: { name: "Testing needed", order: 1 },
  suggestions: { name: "Suggestions", order: 2 },
  built: { name: "Built", order: 3 },
  notes: { name: "Notes", order: 4 },
  other: { name: "", order: 5 },
};
/** The sections every project can have; while editing, missing ones are shown so points can be added. */
const STANDARD = ["left", "testing", "suggestions", "built", "notes"];
const TOKEN_KEY = "vision-board-token";
const LOCK_KEY = "vision-board-lock";       // kept while signed in, for the tab or on the device
const OUT_KEY = "vision-board-signed-out";  // when Sign out was last used on this device
const ITEM = /^(\s*)(?:[-*+]|\d+[.)])\s+(?:\[( |x|X)\]\s+)?(.*)$/;
const BOX = /^(\s*(?:[-*+]|\d+[.)])\s+)\[( |x|X)\]/;

const $ = (sel, root = document) => root.querySelector(sel);

/** Build an element. Text always goes in as text, never as HTML. */
function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === "class") el.className = v;
    else if (k === "text") el.textContent = v;
    else if (k === "style") el.setAttribute("style", v);
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? "" : String(v));
  }
  for (const kid of kids.flat(Infinity)) {
    if (kid == null || kid === false) continue;
    el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  }
  return el;
}

const safeUrl = (u) => (/^https?:\/\/[^\s<>"]+$/i.test(u) ? u : null);
const slug = (s) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50) || "project";
const anchorOf = (file) => `p-${slug(file.replace(/\.md$/i, ""))}`;
/** A short code made from a text: always the same one for the same text. */
const codeOf = (s) => [...s].reduce((n, c) => ((n * 33) ^ c.codePointAt(0)) >>> 0, 5381).toString(36);
/**
 * Each file's address. A slug is cut at 50 letters and has only a-z and 0-9, so two files can get the
 * same one. It goes to the file whose name is exactly that (project.md has p-project), or else to the
 * one with the shortest name; the others get a code made from their own name added. So an address can
 * change when a file with the same slug comes or goes.
 */
function anchorsOf(files) {
  const plain = new Set(files.map(anchorOf));
  const used = new Map(); // address → file
  const exact = (f) => anchorOf(f) === `p-${f.replace(/\.md$/i, "")}`;
  for (const f of [...files].sort((a, b) => exact(b) - exact(a) || a.length - b.length || (a < b ? -1 : 1))) {
    let a = anchorOf(f);
    while (used.has(a) || (a !== anchorOf(f) && plain.has(a))) a = `${anchorOf(f)}-${codeOf(a + f)}`;
    used.set(a, f);
  }
  return new Map([...used].map(([a, f]) => [f, a]));
}
const splitLines = (text) => text.replace(/\r\n?/g, "\n").split("\n");
const oneLine = (s) => s.replace(/[\r\n]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 500);
const indentOf = (line) => (line.match(/^\s*/)?.[0] ?? "").replace(/\t/g, "  ").length;

function formatDate(d) {
  if (!d || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return d || "";
  const [y, m, day] = d.split("-").map(Number);
  return new Date(y, m - 1, day).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}
function b64encode(text) {
  const bytes = new TextEncoder().encode(text);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
function b64decode(b64) {
  return new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s/g, "")), (c) => c.charCodeAt(0)));
}

function newProjectText(name, vision, link) {
  return [
    `# ${name}`, "",
    vision || "What this project should become, in a sentence or two.", "",
    ...(link ? [`Link: ${link}`, ""] : []),
    "## Built", "",
    "## Left", "",
    "## Testing needed", "",
    "## Suggestions", "",
    "## Notes", "",
  ].join("\n");
}

// ---------- reading a project file ----------
function kindOf(title) {
  const t = title.toLowerCase();
  if (/\btest/.test(t)) return "testing";
  if (/\b(not done|left|to ?do|todo|next|planned|backlog|missing)\b/.test(t)) return "left";
  if (/\b(built|done|shipped|finished|released|working)\b/.test(t)) return "built";
  if (/\b(suggest\w*|ideas?)\b/.test(t)) return "suggestions";
  if (/\bnotes?\b/.test(t)) return "notes";
  return "other";
}

/**
 * Sections, groups (### headings) and points, each with the line it is on, so that changes can be
 * made to exactly those lines. A group's `last` is its last line with something on it.
 */
function parseProject(text, file) {
  const p = { file, title: "", intro: [], meta: {}, sections: [] };
  let sec = null;
  let code = null;
  const lines = splitLines(text);
  const group = () => sec.groups[sec.groups.length - 1];
  lines.forEach((raw, i) => {
    const line = raw.replace(/\s+$/, "");
    if (code) {
      if (/^\s*```/.test(line)) {
        (sec ? sec.blocks : p.intro).push({ type: "code", text: code.join("\n"), line: i });
        if (sec) group().last = i;
        code = null;
      } else code.push(raw);
      return;
    }
    if (/^\s*```/.test(line)) { code = []; return; }
    let m;
    if ((m = /^#\s+(.+)$/.exec(line)) && !p.title && !sec) { p.title = m[1].trim(); return; }
    if ((m = /^##\s+(.+)$/.exec(line))) {
      const title = m[1].trim();
      sec = { title, kind: kindOf(title), line: i, blocks: [], groups: [{ title: null, line: i, last: i }] };
      p.sections.push(sec);
      return;
    }
    if ((m = /^#{3,6}\s+(.+)$/.exec(line))) {
      if (sec) { sec.blocks.push({ type: "group", text: m[1].trim(), line: i }); sec.groups.push({ title: m[1].trim(), line: i, last: i }); }
      else p.intro.push({ type: "para", text: m[1].trim(), line: i });
      return;
    }
    if (!line.trim()) { if (sec) sec.blocks.push({ type: "gap" }); return; }
    if ((m = ITEM.exec(line))) {
      const depth = Math.min(2, Math.floor(indentOf(m[1]) / 2));
      const block = { type: "item", text: m[3], checked: m[2] === undefined ? null : m[2] !== " ", depth, line: i };
      if (sec) { sec.blocks.push(block); group().last = i; } else p.intro.push(block);
      return;
    }
    if (!sec && (m = /^([A-Z][A-Za-z ]{0,20}):\s+(.+)$/.exec(line.trim()))) { p.meta[m[1].toLowerCase()] = m[2].trim(); return; }
    const target = sec ? sec.blocks : p.intro;
    const last = target[target.length - 1];
    if (last && last.type === "para") last.text += " " + line.trim();
    else target.push({ type: "para", text: line.trim(), line: i });
    if (sec) group().last = i;
  });
  if (!p.title) p.title = file.replace(/\.md$/i, "");
  p.counts = countsOf(p);
  return p;
}

function countsOf(p) {
  const c = { built: 0, left: 0, testing: 0, tested: 0, suggestions: 0 };
  for (const s of p.sections) {
    for (const b of s.blocks) {
      if (b.type !== "item" || b.depth) continue;
      if (s.kind === "built") c.built++;
      else if (s.kind === "left") { if (b.checked) c.built++; else c.left++; }
      else if (s.kind === "testing") { if (b.checked) c.tested++; else c.testing++; }
      else if (s.kind === "suggestions") c.suggestions++;
    }
  }
  c.planned = c.built + c.left;
  c.pct = c.planned ? Math.round((c.built / c.planned) * 100) : null;
  return c;
}

// ---------- inline text: **bold**, *italic*, `code`, [links](https://…) ----------
const INLINE = /(`[^`]+`)|\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^)\s]+)\)|(?<![\w*])\*([^*\s][^*]*)\*(?!\w)|(?<!\w)_([^_\s][^_]*)_(?!\w)|(https?:\/\/[^\s)<>"]+)/g;
function inline(text, query) {
  const out = [];
  let at = 0;
  for (const m of text.matchAll(INLINE)) {
    if (m.index > at) out.push(marked(text.slice(at, m.index), query));
    if (m[1]) out.push(h("code", {}, marked(m[1].slice(1, -1), query)));
    else if (m[2]) out.push(h("strong", {}, marked(m[2], query)));
    else if (m[3]) {
      const url = safeUrl(m[4]);
      out.push(url ? h("a", { href: url, target: "_blank", rel: "noopener noreferrer" }, marked(m[3], query)) : m[0]);
    } else if (m[5] || m[6]) out.push(h("em", {}, marked(m[5] || m[6], query)));
    else if (m[7]) out.push(h("a", { href: m[7], target: "_blank", rel: "noopener noreferrer" }, marked(m[7], query)));
    at = m.index + m[0].length;
  }
  if (at < text.length) out.push(marked(text.slice(at), query));
  return out;
}
/** Plain text with search hits highlighted. */
function marked(text, query) {
  if (!query) return [text];
  const out = [];
  const lower = text.toLowerCase();
  let at = 0;
  for (let i = lower.indexOf(query); i >= 0; i = lower.indexOf(query, i + query.length)) {
    if (i > at) out.push(text.slice(at, i));
    out.push(h("mark", { class: "hit", text: text.slice(i, i + query.length) }));
    at = i + query.length;
  }
  if (at < text.length) out.push(text.slice(at));
  return out;
}

// ---------- where the files come from ----------
class Conflict extends Error {}
class StoreError extends Error {}
const wanted = (name) => /\.md$/i.test(name) && !name.startsWith("_") && !/^readme\.md$/i.test(name);

/** The repository through the GitHub API, with the owner's token: reads are fresh, writes are commits. */
function githubStore(repo, branch, token) {
  const api = `https://api.github.com/repos/${repo}`;
  const root = `${api}/contents/projects`;
  const headers = (extra = {}) => ({ Accept: "application/vnd.github+json", Authorization: `Bearer ${token}`, "X-GitHub-Api-Version": "2022-11-28", ...extra });
  const ref = `?ref=${encodeURIComponent(branch)}`;
  async function failure(r, saving) {
    const j = await r.json().catch(() => ({}));
    const msg = j.message || "";
    if (r.status === 401) return new StoreError(`GitHub doesn't accept the token. ${saving ? "Reload the page, click Edit and enter" : "Enter"} the GitHub token again, or a new one.`);
    if (r.status === 409 || (r.status === 422 && /sha|does not match/i.test(msg))) return new Conflict(msg);
    if (r.status === 403 && /rate limit/i.test(msg)) return new StoreError("GitHub's rate limit was reached. Try again in a few minutes.");
    if (saving && (r.status === 403 || r.status === 404)) return new StoreError(`The token can't save to ${repo}. Give it Contents: Read and write on that repository.`);
    if (r.status === 404) return new StoreError(`The token can't see ${repo}. Give it access to that repository.`);
    return new StoreError(msg || `GitHub answered ${r.status}`);
  }
  return {
    token,
    /** The project files and their versions (git blob shas). */
    async list() {
      const r = await fetch(root + ref, { headers: headers(), cache: "no-store" });
      if (r.status === 404) {
        // no projects folder yet, or no access at all: tell them apart
        const check = await fetch(api, { headers: headers(), cache: "no-store" });
        if (!check.ok) throw await failure(check, false);
        return [];
      }
      if (!r.ok) throw await failure(r, false);
      const j = await r.json();
      return (Array.isArray(j) ? j : []).filter((f) => f.type === "file" && wanted(f.name)).map((f) => ({ name: f.name, sha: f.sha }));
    },
    async get(name) {
      const r = await fetch(`${root}/${encodeURIComponent(name)}${ref}`, { headers: headers(), cache: "no-store" });
      if (!r.ok) throw await failure(r, false);
      const j = await r.json();
      return { text: b64decode(j.content || ""), sha: j.sha };
    },
    async put(name, text, sha, message) {
      const body = { message, content: b64encode(text), branch, ...(sha ? { sha } : {}) };
      const r = await fetch(`${root}/${encodeURIComponent(name)}`, { method: "PUT", headers: headers({ "Content-Type": "application/json" }), body: JSON.stringify(body) });
      if (!r.ok) {
        if (r.status === 422 && !sha) throw new Conflict("already there");
        throw await failure(r, true);
      }
      return (await r.json()).content.sha;
    },
    async del(name, sha, message) {
      const r = await fetch(`${root}/${encodeURIComponent(name)}`, { method: "DELETE", headers: headers({ "Content-Type": "application/json" }), body: JSON.stringify({ message, sha, branch }) });
      if (!r.ok) throw await failure(r, true);
    },
  };
}

/** The site's own copy of the files: on GitHub Pages the deploy lists them in projects/index.json. */
async function listSiteFiles() {
  try {
    const r = await fetch(`projects/index.json?t=${Date.now()}`, { cache: "no-store" });
    if (r.ok) {
      const j = await r.json();
      if (Array.isArray(j.files)) return j.files.filter((f) => f && typeof f.name === "string" && wanted(f.name));
    }
  } catch { /* fall through */ }
  if (!state.visit) return null; // signed out meanwhile: ask for nothing more
  // On this computer, `python3 -m http.server` lists the folder instead.
  try {
    const r = await fetch(`projects/?t=${Date.now()}`, { cache: "no-store" });
    if (r.ok && (r.headers.get("Content-Type") || "").includes("html")) {
      const page = await r.text();
      const names = [...page.matchAll(/href="([^"?#/]+\.md)"/gi)].map((m) => decodeURIComponent(m[1])).filter(wanted);
      return [...new Set(names)].map((name) => ({ name }));
    }
  } catch { /* fall through */ }
  return null;
}

// ---------- state ----------
/** Everything that signing out clears. */
const emptyBoard = () => ({
  visit: 0,          // 0 while the page is locked, else a new number each time it opens
  kept: false,       // whether the browser remembers the sign-in (storage can be blocked)
  loaded: false,     // whether the projects have come since it opened: no editing before that
  view: "",          // the file of the open project, or "" for home
  places: { home: 0, project: 0 }, // how far down each was left
  store: null,       // set once there's a token; reads then come from the API too
  editing: false,
  texts: new Map(),  // file → { text, sha, dirty, saving, timer, labels, error }
  order: [],         // files, in the order shown
  updated: new Map(),
  projects: [],
  problems: [],
  query: "",
  undo: [],          // { file, text, label }
  adding: null,      // { id, value }
  open: new Map(),   // "file|release" → open?
  signature: "",
  lost: 0,           // how often a change was dropped because the file had changed on GitHub
});
const state = { repo: null, branch: "main", ...emptyBoard() };

const fileState = (text, sha) => ({ text, sha, dirty: false, saving: false, timer: 0, labels: [], error: null });

function reparse() {
  const files = state.order.filter((f) => state.texts.has(f));
  const anchors = anchorsOf(files);
  state.projects = files.map((f) => ({ ...parseProject(state.texts.get(f).text, f), updated: state.updated.get(f), anchor: anchors.get(f) }));
  // stay on the open project if a new file took its address; go home if its own file is gone
  const open = state.projects.find((p) => p.file === state.view);
  if (state.view && !(open && named() === open)) history.replaceState(null, "", open ? `#${open.anchor}` : bareAddress());
}

/** The project the address names; none on home, or when it names nothing that exists. */
const named = () => state.projects.find((p) => `#${p.anchor}` === location.hash);
const bareAddress = () => location.pathname + location.search;

function sortOrder() {
  const byFile = new Map(state.order.map((f) => [f, parseProject(state.texts.get(f).text, f)]));
  state.order.sort((a, b) => {
    const pa = byFile.get(a), pb = byFile.get(b);
    const ua = String(pa.meta.updated || state.updated.get(a) || ""), ub = String(pb.meta.updated || state.updated.get(b) || "");
    return ub.localeCompare(ua) || pa.title.localeCompare(pb.title);
  });
}

// ---------- loading ----------
/**
 * Read the site's copy of every file. Returns whether anything changed. Those copies can be older
 * than GitHub's and have no sha to save with, so they are dropped when editing started in the meantime.
 */
async function loadFromSite() {
  const visit = state.visit;
  const late = () => visit !== state.visit || !!state.store; // signed out, or GitHub's copies are here
  const files = await listSiteFiles();
  if (late()) return false;
  if (!files) {
    state.problems = ["The list of projects couldn't be loaded. On this computer, run python3 -m http.server in the board's folder and open http://127.0.0.1:8000/."];
    return true;
  }
  const texts = await Promise.allSettled(files.map(async (f) => {
    const r = await fetch(`projects/${encodeURIComponent(f.name)}?t=${Date.now()}`, { cache: "no-store" });
    if (!r.ok) throw new Error(`projects/${f.name} couldn't be loaded (${r.status})`);
    return r.text();
  }));
  if (late()) return false;
  const signature = JSON.stringify(files) + texts.map((t) => (t.status === "fulfilled" ? t.value : "!")).join("\u0000");
  if (signature === state.signature) return false;
  state.signature = signature;
  state.problems = [];
  state.texts = new Map();
  state.order = [];
  texts.forEach((t, i) => {
    const f = files[i];
    if (f.updated) state.updated.set(f.name, f.updated);
    if (t.status === "fulfilled") { state.texts.set(f.name, fileState(t.value, null)); state.order.push(f.name); }
    else state.problems.push(t.reason.message || String(t.reason));
  });
  sortOrder();
  reparse();
  return true;
}

/** Read every file through the API; keep the order the page already shows. Returns whether anything changed. */
async function loadFromGitHub(store) {
  const visit = state.visit;
  const list = await store.list();
  if (visit !== state.visit) return false; // signed out meanwhile
  let changed = list.length !== state.order.length || list.some((f) => !state.texts.has(f.name)) || state.problems.length > 0;
  const fresh = await Promise.all(list.map(async (f) => {
    const known = state.texts.get(f.name);
    if (known && known.sha === f.sha) return [f.name, known];
    if (known && (known.dirty || known.saving)) return [f.name, known]; // its save will sort it out
    changed = true;
    const { text, sha } = await store.get(f.name);
    // changed somewhere else: undoing an older change here would put back the old text
    if (known && visit === state.visit) state.undo = state.undo.filter((u) => u.file !== f.name);
    return [f.name, fileState(text, sha)];
  }));
  if (!changed || visit !== state.visit) return false;
  state.problems = [];
  state.texts = new Map(fresh);
  const names = list.map((f) => f.name);
  const fresher = names.filter((f) => !state.order.includes(f));
  state.order = [...state.order.filter((f) => names.includes(f)), ...fresher];
  if (!state.signature) sortOrder();
  state.undo = state.undo.filter((u) => state.texts.has(u.file));
  reparse();
  return true;
}

// ---------- saving ----------
function queueSave(file) {
  const t = state.texts.get(file);
  if (!t) return;
  t.dirty = true;
  t.error = null;
  clearTimeout(t.timer);
  t.timer = setTimeout(() => saveFile(file), 2500);
  showStatus();
}

async function saveFile(file) {
  const t = state.texts.get(file);
  if (!t || !state.store) return;
  t.timer = 0;
  if (t.saving) { t.timer = setTimeout(() => saveFile(file), 400); return; }
  if (!t.dirty) return;
  t.saving = true;
  t.dirty = false;
  const text = t.text;
  const labels = t.labels.splice(0);
  const title = parseProject(text, file).title;
  const message = labels.length === 1 ? `${title}: ${labels[0]}` : `${title}: ${labels.length} changes`;
  showStatus();
  try {
    const sha = await state.store.put(file, text, t.sha, message);
    t.sha = sha;
    t.error = null;
  } catch (e) {
    if (e instanceof Conflict) {
      state.lost++;
      const fresh = await state.store.get(file).catch(() => null);
      if (fresh) Object.assign(t, { text: fresh.text, sha: fresh.sha, dirty: false, labels: [] });
      state.undo = state.undo.filter((u) => u.file !== file);
      reparse();
      render();
      toast(`${title} was changed on GitHub since this page loaded it, so it was loaded again. Your latest changes to it weren't saved: make them again.`, { ms: 9000 });
    } else if (e instanceof StoreError) {
      t.error = e.message;
      t.dirty = true;
      t.labels.unshift(...labels);
      toast(`Not saved: ${e.message}`, { ms: 9000 });
    } else {
      // no connection: try again shortly
      t.error = "offline";
      t.dirty = true;
      t.labels.unshift(...labels);
      t.timer = setTimeout(() => { t.error = null; saveFile(file); }, 5000);
    }
  } finally {
    t.saving = false;
    // more changes came in while it was saving
    if (t.dirty && !t.timer && t.error === null) t.timer = setTimeout(() => saveFile(file), 400);
    showStatus();
  }
}

const pending = () => [...state.texts.values()].some((t) => t.saving || t.dirty);

/** Save everything now and wait for it. Returns whether everything is saved. */
async function flush() {
  for (const [file, t] of state.texts) {
    if (t.dirty && !t.saving && (t.error === null || t.error === "offline")) { clearTimeout(t.timer); t.timer = 0; t.error = null; saveFile(file); }
  }
  for (let i = 0; i < 200 && [...state.texts.values()].some((t) => t.saving || (t.dirty && t.error === null)); i++) await new Promise((r) => setTimeout(r, 100));
  return !pending();
}

function showStatus() {
  const el = $("#status");
  el.hidden = !state.editing;
  if (!state.editing) return;
  const all = [...state.texts.values()];
  const failed = all.find((t) => t.error && t.error !== "offline");
  let text = "Saved";
  let s = "saved";
  el.title = "Every change is saved to GitHub";
  if (failed) { text = "Not saved"; s = "error"; el.title = failed.error; }
  else if (all.some((t) => t.error === "offline")) { text = "Offline · will retry"; s = "offline"; el.title = "Can't reach GitHub"; }
  else if (all.some((t) => t.saving || t.dirty)) { text = "Saving…"; s = "saving"; el.title = ""; }
  el.textContent = text;
  el.dataset.state = s;
  $("#undo").disabled = !state.undo.length;
}

// ---------- changing the files ----------
/** Change one file's lines: one undo step, a redraw and a save. */
function change(file, label, fn) {
  const t = state.texts.get(file);
  if (!t || !state.editing) return;
  const before = t.text;
  const lines = splitLines(before);
  fn(lines);
  const after = lines.join("\n");
  if (after === before) return;
  state.undo.push({ file, text: before, label });
  if (state.undo.length > 100) state.undo.shift();
  t.text = after;
  t.labels.push(label);
  reparse();
  render();
  queueSave(file);
  toast(label[0].toUpperCase() + label.slice(1), { undo: true });
}

function undo() {
  const last = state.undo.pop();
  if (!last) return;
  const t = state.texts.get(last.file);
  if (!t) return;
  t.text = last.text;
  t.labels.push(`undid: ${last.label}`);
  reparse();
  render();
  queueSave(last.file);
  toast("Undone");
}

const shortly = (s) => (s.length > 60 ? s.slice(0, 57) + "…" : s);
const itemText = (line) => (ITEM.exec(line)?.[3] ?? line).trim();

function toggleItem(file, line) {
  const current = splitLines(state.texts.get(file).text)[line] ?? "";
  const ticking = !/^\s*(?:[-*+]|\d+[.)])\s+\[[xX]\]/.test(current);
  change(file, `${ticking ? "ticked" : "unticked"} “${shortly(itemText(current))}”`, (lines) => {
    const l = lines[line];
    if (l === undefined || !ITEM.test(l)) return;
    if (BOX.test(l)) lines[line] = l.replace(BOX, (_, pre, c) => `${pre}[${c === " " ? "x" : " "}]`);
    else lines[line] = l.replace(/^(\s*(?:[-*+]|\d+[.)])\s+)/, "$1[x] ");
  });
}

function removeItem(file, line) {
  const current = splitLines(state.texts.get(file).text)[line] ?? "";
  change(file, `removed “${shortly(itemText(current))}”`, (lines) => {
    if (lines[line] === undefined || !ITEM.test(lines[line])) return;
    const indent = indentOf(lines[line]);
    let end = line;
    // its own sub-points go with it
    while (end + 1 < lines.length && lines[end + 1].trim() && indentOf(lines[end + 1]) > indent) end++;
    lines.splice(line, end - line + 1);
  });
}

/**
 * Add a point after line `at.after` (the last line of its list, or the heading of an empty one),
 * or in a new section at the end when `at.after` is null. Returns the line it went on.
 */
function addItem(file, at, raw) {
  const text = oneLine(raw);
  if (!text) return null;
  const item = `- ${at.kind === "left" || at.kind === "testing" ? "[ ] " : ""}${text}`;
  let placed = null;
  change(file, `added “${shortly(text)}”`, (lines) => {
    const blankAt = (i) => i < lines.length && !lines[i].trim();
    if (at.after === null) {
      while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
      lines.push("", `## ${KINDS[at.kind].name}`, "", item, "");
      placed = lines.length - 2;
      return;
    }
    const after = at.after;
    if (/^#{2,6}\s/.test(lines[after] ?? "")) {
      // an empty list: below its heading, with a blank line either side
      if (blankAt(after + 1)) { placed = after + 2; lines.splice(placed, 0, item); }
      else { placed = after + 2; lines.splice(after + 1, 0, "", item); }
      if (placed + 1 < lines.length && lines[placed + 1].trim()) lines.splice(placed + 1, 0, "");
      return;
    }
    placed = after + 1;
    lines.splice(placed, 0, item);
  });
  return placed;
}

// ---------- drawing ----------
function itemEl(p, b, kind, query) {
  let text = b.text;
  let claude = false;
  const c = /\s*\((claude)\)\s*$/i.exec(text);
  if (c) { claude = true; text = text.slice(0, c.index); }
  const cut = text.indexOf(" — ");
  const main = cut >= 0 ? text.slice(0, cut) : text;
  const detail = cut >= 0 ? text.slice(cut + 3) : "";
  const editable = state.editing && !query && b.line !== undefined;
  const tickable = editable && (b.checked !== null || kind === "left" || kind === "testing");
  const box = b.checked !== null || kind === "left" || kind === "testing";
  const markClass = !box ? "mark dot" : b.checked ? "mark on" : "mark";
  const label = b.checked ? (kind === "testing" ? "Tested" : "Done") : (kind === "testing" ? "Not tested yet" : "Open");
  const mark = tickable
    ? h("button", { class: markClass, type: "button", "data-k": `${p.file}|${b.line}|tick`, "aria-pressed": String(!!b.checked), "aria-label": `${b.checked ? "Untick" : "Tick"}: ${main}`, title: b.checked ? "Untick" : "Tick", onclick: () => toggleItem(p.file, b.line) })
    : h("span", { class: markClass, role: box ? "img" : null, "aria-label": box ? label : null });
  return h("li", { class: b.depth ? `depth-${b.depth}` : null },
    mark,
    h("span", { class: b.checked && kind !== "built" ? "done-text" : null },
      inline(main, query),
      detail ? h("span", { class: "detail" }, " — ", inline(detail, query)) : null,
      claude ? h("span", { class: "badge", title: "Suggested by Claude", text: "Claude" }) : null),
    editable
      ? h("button", { class: "remove", type: "button", "data-k": `${p.file}|${b.line}|remove`, title: "Remove", "aria-label": `Remove: ${main}`, onclick: () => removeItem(p.file, b.line), text: "×" })
      : h("span"));
}

const matches = (text, query) => !query || text.toLowerCase().includes(query);

/** "+ add" under a list, which turns into a line to type in. */
function addRow(p, at) {
  const id = `${p.file}|${at.after === null ? "new:" + at.kind : at.after}`;
  if (!(state.adding && state.adding.id === id)) {
    return h("div", { class: "add-row" }, h("button", {
      class: "add-link", type: "button", "data-k": `${id}|add`, "aria-label": `Add to ${at.label}`,
      onclick: () => { state.adding = { id, value: "" }; render(); },
      text: "+ add",
    }));
  }
  const input = h("input", {
    class: "add-input", "data-adding": id, maxlength: "500", "aria-label": `Add to ${at.label}`,
    placeholder: at.kind === "suggestions" ? "An idea…" : at.kind === "notes" ? "A note…" : "What is it?",
  });
  input.value = state.adding.value;
  input.addEventListener("input", () => { if (state.adding) state.adding.value = input.value; });
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.isComposing) {
      e.preventDefault();
      const value = input.value;
      if (!oneLine(value)) { state.adding = null; render(); return; }
      // stay on the line, ready for the next point, which goes below this one
      state.adding = null;
      const line = addItem(p.file, at, value);
      if (line !== null) { state.adding = { id: `${p.file}|${line}`, value: "" }; render(); }
    } else if (e.key === "Escape") { e.preventDefault(); state.adding = null; render(); }
  });
  input.addEventListener("blur", () => {
    setTimeout(() => {
      if (state.adding && state.adding.id === id && !state.adding.value.trim() && !document.activeElement?.matches?.(".add-input")) { state.adding = null; render(); }
    }, 150);
  });
  return h("div", { class: "add-row" }, input, h("p", { class: "add-hint", text: "Enter adds it · Esc stops · “ — ” starts a note" }));
}
/** The blocks of one section, filtered by the search, as DOM. */
function sectionBody(p, sec, query, showAll) {
  const kind = sec.kind;
  const groups = sec.groups.map((g) => ({ ...g, blocks: [] }));
  let gi = 0;
  for (const b of sec.blocks) {
    if (b.type === "group") { gi++; continue; }
    if (b.type !== "gap") groups[gi].blocks.push(b);
  }
  const editing = state.editing && !query;
  const keep = (b) => showAll || matches(b.text || "", query);
  const drawn = [];
  let shownItems = 0;
  const firstWithItems = groups.findIndex((g) => g.title && g.blocks.some((b) => b.type === "item"));
  groups.forEach((g, index) => {
    const titleHit = g.title && query && matches(g.title, query);
    const blocks = titleHit ? g.blocks : g.blocks.filter(keep);
    // the part before the first ### only shows when it has something, or when there are no groups
    if (!g.title && !blocks.length && !(editing && groups.length === 1)) return;
    if (g.title && !blocks.length && !titleHit && !editing) return;
    shownItems += blocks.filter((b) => b.type === "item" && !b.depth).length;
    const body = [];
    let list = null;
    for (const b of blocks) {
      if (b.type === "item") {
        if (!list) { list = h("ul", { class: "items" }); body.push(list); }
        list.append(itemEl(p, b, kind, query));
      } else {
        list = null;
        if (b.type === "code") body.push(h("pre", { text: b.text }));
        else body.push(h("p", {}, inline(b.text, query)));
      }
    }
    if (editing) body.push(addRow(p, { kind, after: g.last, label: g.title || sec.title }));
    if (kind === "built" && g.title) {
      const parts = g.title.split(" · ");
      const top = blocks.filter((b) => b.type === "item" && !b.depth).length;
      const key = `${p.file}|${g.title}`;
      const isOpen = query ? true : state.open.has(key) ? state.open.get(key) : index === firstWithItems;
      const details = h("details", { class: "release", open: isOpen ? true : null },
        h("summary", {}, h("b", {}, marked(parts[0], query)),
          parts.slice(1).map((x, j) => [" ", h("span", { class: j === 0 && /\d{4}|\d{1,2} \w{3}/.test(x) ? "date" : "headline" }, marked(x, query))]),
          " ", h("span", { class: "n num", "aria-label": `${top} built`, text: top })),
        body);
      details.addEventListener("toggle", () => { if (!query) state.open.set(key, details.open); });
      drawn.push(details);
    } else {
      if (g.title) drawn.push(h("h4", {}, inline(g.title, query)));
      drawn.push(...body);
    }
  });
  const hasReleases = kind === "built" && drawn.some((n) => n.tagName === "DETAILS");
  return { nodes: hasReleases ? [h("div", { class: "built-grid" }, drawn)] : drawn, shownItems };
}

function legend(c) {
  return h("ul", { class: "legend num" },
    h("li", {}, h("i", { class: "sw built" }), h("b", { text: c.built }), " built"),
    h("li", {}, h("i", { class: "sw left" }), h("b", { text: c.left }), " left"),
    h("li", {}, h("i", { class: "sw test" }), h("b", { text: c.testing }), " to test"),
    h("li", {}, h("i", { class: "sw idea" }), h("b", { text: c.suggestions }), c.suggestions === 1 ? " suggestion" : " suggestions"));
}

const percent = (c) => (c.pct === null ? "–" : [String(c.pct), h("small", { text: "%" })]);
const progressBar = (c) => h("span", { style: `width:${c.planned ? ((c.built / c.planned) * 100).toFixed(2) : 0}%` });

/** A project on home: a small square card that opens it. */
function tileEl(p) {
  const c = p.counts;
  const label = `${p.title}: ${c.pct === null ? "nothing planned yet" : `${c.pct}% built, ${c.left} left`}`;
  return h("li", {}, h("a", { class: "tile", href: `#${p.anchor}`, "data-k": `${p.file}||tile`, "aria-label": label },
    h("span", { class: "t-name" }, h("span", { text: p.title })), " ",
    h("span", { class: "t-pct num" }, percent(c)), " ",
    h("span", { class: "t-left num", text: `${c.left} left` }), " ",
    h("span", { class: "bar" }, progressBar(c))));
}

function projectEl(p, query) {
  const anchor = p.anchor;
  const titleHit = query && matches(p.title, query);
  const showAll = !query || titleHit;
  const cols = [];
  let found = 0;
  const sections = [...p.sections];
  if (state.editing && !query) {
    for (const kind of STANDARD) if (!sections.some((s) => s.kind === kind)) sections.push({ title: KINDS[kind].name, kind, line: null, blocks: [], groups: [], missing: true });
  }
  sections.sort((a, b) => KINDS[a.kind].order - KINDS[b.kind].order);
  for (const s of sections) {
    let nodes = [];
    let shownItems = 0;
    if (s.missing) nodes = [addRow(p, { kind: s.kind, after: null, label: s.title })];
    else ({ nodes, shownItems } = sectionBody(p, s, showAll ? "" : query, showAll));
    if (!s.missing) found += nodes.length;
    if (!nodes.length && !showAll) continue;
    const counted = s.kind !== "notes" && s.kind !== "other";
    const total = s.blocks.filter((b) => b.type === "item" && !b.depth).length;
    cols.push(h("section", { class: `col ${s.kind}${s.kind === "built" || s.kind === "notes" || s.kind === "other" ? " wide" : ""}` },
      h("h3", {}, s.title, counted ? h("span", { class: "count num", text: query && !showAll ? `${shownItems} of ${total}` : total }) : null),
      nodes.length ? nodes : h("p", { class: "empty", text: "Nothing yet." })));
  }
  if (query && !titleHit && !found) return null;
  const c = p.counts;
  const link = safeUrl(p.meta.link || "");
  const site = safeUrl(p.meta.site || "");
  const updated = p.meta.updated || p.updated;
  const other = Object.entries(p.meta).filter(([k]) => !["link", "site", "version", "updated"].includes(k));
  const editFile = state.repo ? `https://github.com/${state.repo}/edit/${state.branch}/projects/${encodeURIComponent(p.file)}` : null;
  let del = null;
  if (state.editing) {
    del = h("button", { class: "btn small danger", type: "button", title: `Delete projects/${p.file}`, text: "Delete" });
    del.addEventListener("click", () => armDelete(del, p));
  }
  return h("article", { class: "project sheet margin", id: anchor, "aria-labelledby": `${anchor}-title` },
    h("div", { class: "p-head" },
      // opening a project puts the focus here; among search results the name opens it
      h("h2", { id: `${anchor}-title`, tabindex: "-1", "data-k": `${p.file}||title` }, query ? h("a", { href: `#${anchor}` }, marked(p.title, query)) : p.title),
      p.meta.version ? h("span", { class: "chip", text: p.meta.version }) : null,
      link ? h("a", { class: "btn small", href: link, target: "_blank", rel: "noopener noreferrer", text: "Repository ↗" }) : null,
      site ? h("a", { class: "btn small", href: site, target: "_blank", rel: "noopener noreferrer", text: "Site ↗" }) : null,
      state.editing && editFile ? h("a", { class: "btn small", href: editFile, target: "_blank", rel: "noopener", title: "Change the whole file in GitHub's editor", text: "Edit text ↗" }) : null,
      del),
    p.intro.map((b) => b.type === "item"
      ? h("ul", { class: "items" }, itemEl(p, { ...b, line: undefined }, "other", query))
      : b.type === "code" ? h("pre", { text: b.text }) : h("p", { class: "p-vision" }, inline(b.text, query))),
    updated || other.length ? h("p", { class: "p-meta" },
      updated ? h("span", { text: `Updated ${formatDate(updated)}` }) : null,
      other.map(([k, v]) => h("span", {}, `${k[0].toUpperCase()}${k.slice(1)}: `, inline(v, "")))) : null,
    h("div", { class: "p-progress" },
      h("div", { class: "p-pct num" }, percent(c)),
      h("div", { class: "bar", role: "img", "aria-label": `${c.built} built, ${c.left} left` }, progressBar(c)),
      legend(c)),
    h("div", { class: "cols" }, cols));
}

/** Home: how far everything is, then a tile for each project. */
function homeEls() {
  const all = { built: 0, left: 0, testing: 0, suggestions: 0 };
  for (const p of state.projects) for (const k of Object.keys(all)) all[k] += p.counts[k];
  all.planned = all.built + all.left;
  all.pct = all.planned ? Math.round((all.built / all.planned) * 100) : null;
  const n = state.projects.length;
  return [
    h("section", { class: "hero sheet" },
      h("div", {},
        h("h1", { tabindex: "-1", text: "Vision board" }),
        n ? h("p", { class: "lede num", text: `${n} ${n === 1 ? "project" : "projects"}, ${all.built} of ${all.planned} planned features built.` }) : null),
      h("div", { class: "p-progress" },
        h("div", { class: "p-pct num" }, percent(all)),
        h("div", { class: "bar", role: "img", "aria-label": `${all.built} built, ${all.left} left` }, progressBar(all)),
        legend(all))),
    n ? h("ul", { id: "tiles", "aria-label": "Projects" }, state.projects.map(tileEl))
      : h("p", { class: "nothing", text: state.editing ? "No projects yet. Click + New project." : "No projects yet." }),
  ];
}

/** Every project with something that matches, each with only its matching points. */
function searchEls(query) {
  const shown = state.projects.map((p) => projectEl(p, query)).filter(Boolean);
  if (!shown.length) return [h("p", { class: "nothing", text: `Nothing matches “${query}”.` })];
  return [h("p", { class: "found", text: `“${query}” is in ${shown.length} ${shown.length === 1 ? "project" : "projects"}.` }), shown];
}

/** What can be done here, in a line at the bottom. */
function helpText(home) {
  if (state.editing) {
    return [
      state.query ? "Editing. Clear the search to change points. "
        : home ? "Editing. Open a project to add, tick or remove points, or click + New project. "
          : "Editing. Click a square to tick it, × to remove a point, + add to add one. ",
      "Changes are saved to GitHub a moment later, as commits; ", h("b", { text: "Undo" }), " takes the last one back.",
    ];
  }
  return [
    home && state.projects.length ? "Choose a project to open it. " : null,
    "Each project is a plain Markdown file in ", h("code", { text: "projects/" }), ". Change it in any editor and push, or click Edit. Progress is built ÷ (built + left).",
  ];
}

function render() {
  if (!state.visit) return; // locked: nothing of the board goes on the page
  const query = state.query;
  const from = state.view;
  const open = named();
  state.view = open ? open.file : "";
  const scrollY = window.scrollY;
  const focused = document.activeElement instanceof HTMLElement ? document.activeElement.dataset.k : undefined;
  // replaceChildren takes nodes, not arrays: flatten them first
  $("#app").replaceChildren(...[
    state.problems.map((t) => h("p", { class: "problem", text: t })),
    query ? searchEls(query)
      : open ? [h("a", { class: "btn small", id: "back", href: "#", "data-k": "back" }, h("span", { "aria-hidden": "true", text: "←" }), "All projects"), projectEl(open, "")]
        : homeEls(),
    h("p", { class: "foot" }, helpText(!open && !query),
      savedToken() && !state.editing ? [" ", h("button", { class: "link-button", type: "button", onclick: forget, text: "Forget the GitHub token on this device" })] : null),
  ].flat(Infinity).filter((x) => x != null && x !== false));
  window.scrollTo(0, scrollY);
  if (state.adding) {
    const input = document.querySelector(`input[data-adding="${CSS.escape(state.adding.id)}"]`);
    if (input) { input.focus({ preventScroll: true }); input.setSelectionRange(input.value.length, input.value.length); }
    // something typed but not added yet waits while another project, or home, is open
    else if (!state.adding.value.trim() || state.adding.id.startsWith(`${state.view}|`)) state.adding = null;
  } else if (focused) {
    // keep the keyboard where it was: on the same control, or the next point's after a removal
    const all = [...document.querySelectorAll("[data-k]")];
    const same = all.find((el) => el.dataset.k === focused);
    const [file, line, what] = focused.split("|");
    const next = same || all.find((el) => { const [f, l, w] = el.dataset.k.split("|"); return f === file && w === what && Number(l) >= Number(line); });
    next?.focus({ preventScroll: true });
  }
  showHeader();
  if (!query && state.view !== from) arrive(from);
}

// ---------- going from one view to another ----------
/** Another view is on the page now: a project from its top, home where it was left. The keyboard goes along. */
function arrive(from) {
  if (state.view) {
    window.scrollTo(0, 0);
    const typing = $(".add-input");
    if (typing) typing.scrollIntoView({ block: "center" });
    else $("#app h2").focus({ preventScroll: true });
    return;
  }
  window.scrollTo(0, state.places.home);
  const tile = [...document.querySelectorAll("#tiles a")].find((a) => a.dataset.k === `${from}||tile`);
  (tile || $("#app h1")).focus({ preventScroll: true });
  tile?.scrollIntoView({ block: "nearest" });
}

const place = () => (state.view ? "project" : "home");

/** The address changed (a tile, a link, Back, Forward): show what it names, and leave the search. */
function follow() {
  if (!state.visit) return;
  const searching = !!state.query;
  const from = state.view;
  if (searching) {
    state.query = "";
    $("#q").value = "";
  } else {
    if ((named()?.file ?? "") === from) return;
    state.places[place()] = window.scrollY;
  }
  render();
  if (state.view === from) arrive(from);
}

/** Search every project; an empty search goes back to the view before, where it was. */
function search(text) {
  const before = state.query;
  if (!before) state.places[place()] = window.scrollY;
  state.query = text.trim().toLowerCase();
  state.adding = null;
  render();
  if (state.query !== before) window.scrollTo(0, state.query ? 0 : state.places[place()]);
}

function showHeader() {
  const canEdit = !!state.repo && location.protocol !== "file:";
  $("#edit").hidden = !canEdit || !state.loaded || state.editing;
  $("#done").hidden = !state.editing;
  $("#undo").hidden = !state.editing;
  $("#new-project").hidden = !state.editing;
  showStatus();
}

// ---------- toast ----------
let toastTimer = 0;
function toast(text, { ms = 3200, undo: withUndo = false } = {}) {
  if (!state.visit) return; // it could name a project
  const el = $("#toast");
  $("#toast-text").textContent = text;
  $("#toast-undo").hidden = !withUndo;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), withUndo ? Math.max(ms, 5000) : ms);
}

// ---------- opening and locking the page ----------
/** The lock set in index.html: null when there's no tag, and without a hash when the tag can't be read. */
function readLock() {
  const tag = document.querySelector('meta[name="vision-board-lock"]');
  if (!tag) return null;
  const m = /^pbkdf2-sha256\$([1-9]\d{0,7})\$((?:[0-9a-f]{2})+)\$([0-9a-f]{64})$/.exec(tag.content);
  return m ? { value: tag.content, iterations: Number(m[1]), salt: m[2], hash: m[3] } : { value: tag.content };
}
const lock = readLock();

/** Why no password can be checked here, or "". */
function lockProblem() {
  if (!lock.hash) return "The lock in index.html is damaged, so the board stays shut. Set the password again: README.md says how.";
  if (!window.crypto?.subtle) return "The browser can only check a password over https, or at http://127.0.0.1 on the computer the board is on. Open the board there.";
  return "";
}

async function opensLock(id, password) {
  const text = new TextEncoder().encode(`${id.trim().toLowerCase()}:${password}`);
  const salt = Uint8Array.from(lock.salt.match(/../g), (x) => parseInt(x, 16));
  const key = await crypto.subtle.importKey("raw", text, "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: lock.iterations }, key, 256);
  return [...new Uint8Array(bits)].map((b) => b.toString(16).padStart(2, "0")).join("") === lock.hash;
}

/**
 * What the browser keeps while signed in. It has the lock's value in it, so a new password signs every
 * device out, and the time of the last sign-out, so Sign out reaches every tab, sleeping ones too.
 */
const ticket = () => `${localStorage.getItem(OUT_KEY) || 0} ${lock.value}`;
function remembered() {
  try { return [sessionStorage, localStorage].some((s) => s.getItem(LOCK_KEY) === ticket()); } catch { return false; }
}
function rememberSignIn(forever) {
  try { (forever ? localStorage : sessionStorage).setItem(LOCK_KEY, ticket()); } catch { /* storage blocked: works until a reload */ }
}
function forgetSignIn() {
  try { localStorage.setItem(OUT_KEY, String(Date.now())); } catch { /* storage blocked */ }
  try { sessionStorage.removeItem(LOCK_KEY); localStorage.removeItem(LOCK_KEY); } catch { /* storage blocked */ }
}

/** Show the sign-in sheet, and nothing else. */
function askPassword() {
  $(".top").hidden = true;
  $("#app").hidden = true;
  $("#app").replaceChildren();
  $("#lock").hidden = false;
  $("#lock-error").textContent = lockProblem();
  $("#lock-form").elements.namedItem("id").focus();
}

async function unlock(e) {
  e.preventDefault();
  const f = $("#lock-form");
  const button = $("#lock-submit");
  if (button.disabled) return; // one try at a time
  const id = f.elements.namedItem("id");
  const password = f.elements.namedItem("password");
  const err = (t, field) => { $("#lock-error").textContent = t; field?.focus(); field?.select(); };
  err("");
  if (lockProblem()) return err(lockProblem());
  if (!id.value.trim() || !password.value) return err("Type your ID and password.", id.value.trim() ? password : id);
  button.disabled = true;
  try {
    if (!(await opensLock(id.value, password.value))) return err("That ID or password isn't right.", password);
  } catch {
    return err("The browser couldn't check the password. Reload the page and try again.");
  } finally {
    button.disabled = false;
  }
  rememberSignIn(f.elements.namedItem("remember").checked);
  f.reset(); // the password doesn't stay on the page
  await openBoard();
  // the sheet had the keyboard, and it's gone
  if (state.visit && !state.view && document.activeElement === document.body) $("#app h1")?.focus({ preventScroll: true });
}

let visits = 0;
async function openBoard() {
  const visit = state.visit = ++visits;
  state.kept = !!lock && remembered();
  $("#lock").hidden = true;
  $(".top").hidden = false;
  $("#app").hidden = false;
  $("#signout").hidden = !lock;
  $("#app").replaceChildren(h("p", { class: "loading", text: "Loading…" }));
  showHeader(); // its buttons are still as they were before a sign-out
  await loadFromSite();
  if (visit !== state.visit) return;
  state.loaded = true;
  render();
}

/** Lock the page: nothing of the board stays on it, in this tab's memory or in its address. */
function shut() {
  Object.assign(state, emptyBoard());
  // a token for this tab only goes too; one remembered on the device stays until it's forgotten
  try { sessionStorage.removeItem(TOKEN_KEY); } catch { /* storage blocked */ }
  for (const d of document.querySelectorAll("dialog[open]")) d.close();
  for (const f of document.querySelectorAll("form")) f.reset();
  $("#project-file").textContent = "";
  $("#q").value = "";
  $("#toast").classList.remove("show");
  $("#toast-text").textContent = "";
  history.replaceState(null, "", bareAddress());
  askPassword();
}

/** Save what isn't saved yet. If that can't be done, say so and return false: locking now would lose it. */
async function saveFirst() {
  const lost = state.lost;
  if (!(await flush())) { sayUnsaved("Sign out"); return false; }
  return state.lost === lost; // a file that had changed on GitHub: saveFile has said so
}

async function signOut() {
  const typed = state.adding?.value.trim();
  if (typed) {
    const p = state.projects.find((x) => state.adding.id.startsWith(`${x.file}|`));
    if (p) { location.hash = p.anchor; follow(); }
    $(".add-input")?.focus();
    toast(`“${shortly(typed)}” isn't added yet. Press Enter to add it or Esc to drop it, then sign out.`, { ms: 9000 });
    return;
  }
  const button = $("#signout");
  button.disabled = true;
  const saved = await saveFirst();
  button.disabled = false;
  if (!saved || !state.visit) return;
  forgetSignIn();
  shut();
}

/** Signed out in another tab: lock this one too, once its changes are saved. */
async function checkSignIn() {
  if (!state.visit || !state.kept || remembered()) return;
  if (await saveFirst() && state.visit && !remembered()) shut();
}

// ---------- the GitHub token and editing ----------
function savedToken() {
  try { return sessionStorage.getItem(TOKEN_KEY) || localStorage.getItem(TOKEN_KEY); } catch { return null; }
}
function rememberToken(token, forever) {
  try { (forever ? localStorage : sessionStorage).setItem(TOKEN_KEY, token); } catch { /* storage blocked: works until the tab closes */ }
}
function forgetToken() {
  try { sessionStorage.removeItem(TOKEN_KEY); localStorage.removeItem(TOKEN_KEY); } catch { /* storage blocked */ }
}

async function startEditing() {
  const token = state.store ? state.store.token : savedToken();
  if (!token) { openSignIn(); return; }
  const visit = state.visit;
  const button = $("#edit");
  button.disabled = true;
  try {
    await beginWith(token);
  } catch (e) {
    if (visit !== state.visit) return;
    if (!(e instanceof TypeError)) forgetToken();
    state.store = null;
    openSignIn(e instanceof TypeError ? "Can't reach GitHub. Check the connection." : e.message);
  } finally {
    button.disabled = false;
  }
}

/** Returns false when the page was locked before the files had come. */
async function beginWith(token) {
  const visit = state.visit;
  const store = githubStore(state.repo, state.branch, token);
  await loadFromGitHub(store);
  if (visit !== state.visit) return false;
  state.store = store;
  state.editing = true;
  render();
  return true;
}

function openSignIn(error) {
  const f = $("#signin-form");
  $("#signin-repo").textContent = state.repo;
  $("#signin-repo-2").textContent = state.repo;
  $("#signin-error").textContent = error || "";
  $("#signin-error").hidden = !error;
  f.elements.namedItem("token").value = "";
  f.elements.namedItem("remember").checked = false;
  $("#signin-dialog").showModal();
  f.elements.namedItem("token").focus();
}

async function signIn(e) {
  e.preventDefault();
  const f = $("#signin-form");
  const token = f.elements.namedItem("token").value.trim();
  const err = (t) => { $("#signin-error").textContent = t; $("#signin-error").hidden = false; };
  if (!token) return err("Paste the token first.");
  if (/\s/.test(token)) return err("That doesn't look like a token: it has spaces in it.");
  const button = $("#signin-submit");
  button.disabled = true;
  try {
    if (!(await beginWith(token))) return;
    rememberToken(token, f.elements.namedItem("remember").checked);
    f.elements.namedItem("token").value = "";
    $("#signin-dialog").close();
    toast("Editing. Changes are saved to GitHub as you make them.");
  } catch (ex) {
    err(ex instanceof TypeError ? "Can't reach GitHub. Check the connection." : ex.message || String(ex));
  } finally {
    button.disabled = false;
  }
}

/** Some changes couldn't be saved: say why, and which button to click again. */
function sayUnsaved(button) {
  const failed = [...state.texts.values()].find((t) => t.error && t.error !== "offline");
  toast(failed ? `Some changes couldn't be saved: ${failed.error} Reloading the page drops them.` : `Some changes aren't saved yet. Check the connection, then click ${button} again.`, { ms: 9000 });
}

async function stopEditing() {
  const button = $("#done");
  button.disabled = true;
  const saved = await flush();
  button.disabled = false;
  if (!saved) { sayUnsaved("Done"); return; }
  state.editing = false;
  state.adding = null;
  state.undo = [];
  render();
  toast("Saved. The public page updates about a minute after each change.");
}

function forget() {
  forgetToken();
  state.store = null;
  render();
  toast("The token was removed from this device.");
}

function armDelete(btn, p) {
  if (!btn.classList.contains("armed")) {
    btn.classList.add("armed");
    btn.textContent = `Delete ${p.title}?`;
    setTimeout(() => { if (btn.isConnected) { btn.classList.remove("armed"); btn.textContent = "Delete"; } }, 4000);
    return;
  }
  deleteProject(p);
}

async function deleteProject(p) {
  const t = state.texts.get(p.file);
  if (!t) return;
  await flush();
  try {
    await state.store.del(p.file, t.sha, `Remove ${p.title}`);
    state.texts.delete(p.file);
    state.order = state.order.filter((f) => f !== p.file);
    state.undo = state.undo.filter((u) => u.file !== p.file);
    reparse();
    render();
    toast(`Deleted ${p.title}. Its file is still in the repository's history.`, { ms: 7000 });
  } catch (e) {
    toast(e instanceof Conflict ? `${p.title} changed on GitHub; reload the page and try again.` : `Not deleted: ${e.message}`, { ms: 7000 });
  }
}

function freeName(name) {
  let base = slug(name);
  if (base === "readme") base = "readme-project"; // README.md isn't shown as a project
  let file = `${base}.md`;
  for (let n = 2; state.texts.has(file); n++) file = `${base}-${n}.md`;
  return file;
}
function openNewProject() {
  const f = $("#project-form");
  for (const n of ["name", "vision", "link"]) f.elements.namedItem(n).value = "";
  $("#project-error").hidden = true;
  const hint = () => { $("#project-file").textContent = `Saved as projects/${freeName(f.elements.namedItem("name").value)}`; };
  f.elements.namedItem("name").oninput = hint;
  hint();
  $("#project-dialog").showModal();
  f.elements.namedItem("name").focus();
}
async function createProject(e) {
  e.preventDefault();
  const f = $("#project-form");
  const err = (t) => { $("#project-error").textContent = t; $("#project-error").hidden = false; };
  const name = oneLine(f.elements.namedItem("name").value);
  const vision = oneLine(f.elements.namedItem("vision").value);
  const link = f.elements.namedItem("link").value.trim();
  if (!name) return err("Give it a name.");
  if (link && !safeUrl(link)) return err("The link has to start with http:// or https://.");
  const file = freeName(name);
  const text = newProjectText(name, vision, link);
  const visit = state.visit;
  const button = $("#project-create");
  button.disabled = true;
  try {
    const sha = await state.store.put(file, text, null, `Add ${name}`);
    if (visit !== state.visit) return; // signed out meanwhile; the project is saved
    state.texts.set(file, fileState(text, sha));
    state.order.unshift(file);
    reparse();
    $("#project-dialog").close();
    location.hash = state.projects.find((p) => p.file === file).anchor;
    follow();
    toast(`Added ${name}`);
  } catch (ex) {
    err(ex instanceof Conflict ? `projects/${file} already exists. Pick another name.` : ex instanceof TypeError ? "Can't reach GitHub." : ex.message);
  } finally {
    button.disabled = false;
  }
}

// ---------- keeping up with changes made elsewhere ----------
async function poll() {
  await checkSignIn();
  if (!state.visit || document.hidden || state.adding || document.querySelector("dialog[open]") || pending()) return;
  try {
    const changed = state.store ? await loadFromGitHub(state.store) : await loadFromSite();
    if (changed) render();
  } catch { /* try again next time */ }
}

// ---------- appearance ----------
const THEMES = ["system", "light", "dark"];
function storedTheme() {
  try { const t = localStorage.getItem("vision-board-theme"); return THEMES.includes(t) ? t : "system"; } catch { return "system"; }
}
let theme = storedTheme();
function applyTheme(t) {
  if (t === "system") document.documentElement.removeAttribute("data-theme");
  else document.documentElement.dataset.theme = t;
  const name = { system: "System", light: "Light", dark: "Dark" }[t];
  $("#theme-label").textContent = name;
  $("#theme").title = `Appearance: ${name}. Click to change.`;
  $("#theme").setAttribute("aria-label", `Appearance: ${name}`);
}

async function start() {
  applyTheme(theme);
  $("#theme").addEventListener("click", () => {
    theme = THEMES[(THEMES.indexOf(theme) + 1) % THEMES.length];
    try { localStorage.setItem("vision-board-theme", theme); } catch { /* storage blocked */ }
    applyTheme(theme);
  });
  const repo = document.querySelector('meta[name="vision-board-repo"]')?.content || "";
  state.repo = /^[\w.-]+\/[\w.-]+$/.test(repo) ? repo : null;
  state.branch = document.querySelector('meta[name="vision-board-branch"]')?.content || "main";
  $("#edit").addEventListener("click", startEditing);
  $("#done").addEventListener("click", stopEditing);
  $("#undo").addEventListener("click", undo);
  $("#toast-undo").addEventListener("click", () => { $("#toast").classList.remove("show"); undo(); });
  $("#new-project").addEventListener("click", openNewProject);
  $("#lock-form").addEventListener("submit", unlock);
  $("#signout").addEventListener("click", signOut);
  $("#signin-form").addEventListener("submit", signIn);
  $("#signin-cancel").addEventListener("click", () => $("#signin-dialog").close());
  $("#project-form").addEventListener("submit", createProject);
  $("#project-cancel").addEventListener("click", () => $("#project-dialog").close());
  const q = $("#q");
  let typing = 0;
  q.addEventListener("input", () => {
    clearTimeout(typing);
    typing = setTimeout(() => search(q.value), 120);
  });
  q.addEventListener("keydown", (e) => { if (e.key === "Escape") { q.value = ""; search(""); q.blur(); } });
  document.addEventListener("keydown", (e) => {
    const t = e.target;
    const inField = t instanceof HTMLElement && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable);
    if (!state.visit || document.querySelector("dialog[open]") || inField) return;
    if (e.key === "/") { e.preventDefault(); q.focus(); }
    else if (state.editing && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !e.shiftKey) { e.preventDefault(); undo(); }
  });
  window.addEventListener("beforeunload", (e) => {
    if (pending()) { e.preventDefault(); e.returnValue = ""; }
  });
  history.scrollRestoration = "manual"; // arrive() puts each view where it belongs
  window.addEventListener("hashchange", follow);
  document.addEventListener("click", (e) => {
    // a link to what the address already names doesn't change it: leave the search for it from here
    const link = e.target instanceof Element && e.target.closest('a[href^="#"]');
    if (link && state.query && !(e.ctrlKey || e.metaKey || e.shiftKey)) setTimeout(follow);
  });
  // signed out in another tab, now or while this page was asleep (Back can wake a page up as it was)
  window.addEventListener("storage", checkSignIn);
  window.addEventListener("pageshow", (e) => { if (e.persisted) checkSignIn(); });
  if (location.protocol === "file:") {
    $(".top").hidden = !!lock;
    $("#app").replaceChildren(h("p", { class: "problem", text: "Open this page through a web server: run python3 -m http.server in the board's folder, or use the GitHub Pages site." }));
    return;
  }
  setInterval(poll, 60000);
  if (lock && !(lock.hash && remembered())) askPassword();
  else await openBoard();
}

start();
