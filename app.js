"use strict";
/* Vision board: draws every projects/*.md file on one page.
 *
 * A project file is plain Markdown, written like a note:
 *   # Name, a paragraph about it, optional "Key: value" lines (Link, Site, Version, Updated),
 *   then ## sections. Built, Left, Testing needed, Suggestions and Notes are understood;
 *   any other section is shown as written. "- [ ]" is open, "- [x]" is done, "- " is a plain point.
 */

const KINDS = {
  left: { name: "Left", order: 0 },
  testing: { name: "Testing needed", order: 1 },
  suggestions: { name: "Suggestions", order: 2 },
  built: { name: "Built", order: 3 },
  notes: { name: "Notes", order: 4 },
  other: { name: "", order: 5 },
};

const NEW_PROJECT = `# Project name

What this project should become, in a sentence or two.

Link: https://github.com/you/project
Version: 0.1.0

## Built
- The first thing that works

## Left
- [ ] The next feature

## Testing needed
- [ ] What still needs checking

## Suggestions
- Ideas worth trying

## Notes
- Anything else worth remembering
`;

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
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "project";

function formatDate(d) {
  if (!d || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return d || "";
  const [y, m, day] = d.split("-").map(Number);
  return new Date(y, m - 1, day).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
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

function parseProject(text, file) {
  const p = { file, title: "", intro: [], meta: {}, sections: [] };
  let sec = null;
  let code = null;
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  for (const raw of lines) {
    const line = raw.replace(/\s+$/, "");
    if (code) {
      if (/^\s*```/.test(line)) { (sec ? sec.blocks : p.intro).push({ type: "code", text: code.join("\n") }); code = null; }
      else code.push(raw);
      continue;
    }
    if (/^\s*```/.test(line)) { code = []; continue; }
    let m;
    if ((m = /^#\s+(.+)$/.exec(line)) && !p.title && !sec) { p.title = m[1].trim(); continue; }
    if ((m = /^##\s+(.+)$/.exec(line))) {
      const title = m[1].trim();
      sec = { title, kind: kindOf(title), blocks: [] };
      p.sections.push(sec);
      continue;
    }
    if ((m = /^#{3,6}\s+(.+)$/.exec(line))) {
      if (sec) sec.blocks.push({ type: "group", text: m[1].trim() });
      else p.intro.push({ type: "para", text: m[1].trim() });
      continue;
    }
    if (!line.trim()) { if (sec) sec.blocks.push({ type: "gap" }); continue; }
    if ((m = /^(\s*)(?:[-*+]|\d+[.)])\s+(?:\[( |x|X)\]\s+)?(.*)$/.exec(line))) {
      const depth = Math.min(2, Math.floor(m[1].replace(/\t/g, "  ").length / 2));
      const checked = m[2] === undefined ? null : m[2] !== " ";
      const block = { type: "item", text: m[3], checked, depth };
      if (sec) sec.blocks.push(block); else p.intro.push(block);
      continue;
    }
    if (!sec && (m = /^([A-Z][A-Za-z ]{0,20}):\s+(.+)$/.exec(line.trim()))) { p.meta[m[1].toLowerCase()] = m[2].trim(); continue; }
    const target = sec ? sec.blocks : p.intro;
    const last = target[target.length - 1];
    if (last && last.type === "para") last.text += " " + line.trim();
    else target.push({ type: "para", text: line.trim() });
  }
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
    if (m.index > at) out.push(...marked(text.slice(at, m.index), query));
    if (m[1]) out.push(h("code", {}, ...marked(m[1].slice(1, -1), query)));
    else if (m[2]) out.push(h("strong", {}, ...marked(m[2], query)));
    else if (m[3]) {
      const url = safeUrl(m[4]);
      out.push(url ? h("a", { href: url, target: "_blank", rel: "noopener noreferrer" }, ...marked(m[3], query)) : m[0]);
    } else if (m[5] || m[6]) out.push(h("em", {}, ...marked(m[5] || m[6], query)));
    else if (m[7]) out.push(h("a", { href: m[7], target: "_blank", rel: "noopener noreferrer" }, ...marked(m[7], query)));
    at = m.index + m[0].length;
  }
  if (at < text.length) out.push(...marked(text.slice(at), query));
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

// ---------- drawing ----------
const state = { projects: [], problems: [], repo: null, branch: "main", query: "", signature: "" };

function itemEl(b, kind, query) {
  let text = b.text;
  let claude = false;
  const c = /\s*\((claude)\)\s*$/i.exec(text);
  if (c) { claude = true; text = text.slice(0, c.index); }
  const cut = text.indexOf(" — ");
  const main = cut >= 0 ? text.slice(0, cut) : text;
  const detail = cut >= 0 ? text.slice(cut + 3) : "";
  const markClass = b.checked === null ? "mark dot" : b.checked ? "mark on" : "mark";
  const label = b.checked === null ? null : b.checked ? (kind === "testing" ? "Tested" : "Done") : (kind === "testing" ? "Not tested yet" : "Open");
  return h("li", { class: b.depth ? `depth-${b.depth}` : null },
    h("span", { class: markClass, role: label ? "img" : null, "aria-label": label }),
    h("span", { class: b.checked && kind !== "built" ? "done-text" : null },
      ...inline(main, query),
      detail ? h("span", { class: "detail" }, " — ", ...inline(detail, query)) : null,
      claude ? h("span", { class: "badge", title: "Suggested by Claude", text: "Claude" }) : null));
}

function matches(text, query) { return !query || text.toLowerCase().includes(query); }

/** The blocks of one section, filtered by the search, as DOM. */
function sectionBody(sec, query, showAll) {
  const kind = sec.kind;
  // Split into groups at ### headings.
  const groups = [{ title: null, blocks: [] }];
  for (const b of sec.blocks) {
    if (b.type === "group") groups.push({ title: b.text, blocks: [] });
    else if (b.type !== "gap" || groups[groups.length - 1].blocks.length) groups[groups.length - 1].blocks.push(b);
  }
  const keep = (b) => showAll || matches(b.text || "", query);
  const drawn = [];
  let shownItems = 0;
  groups.forEach((g, gi) => {
    const visible = g.blocks.filter((b) => b.type !== "gap" && keep(b));
    const titleHit = g.title && query && matches(g.title, query);
    const blocks = titleHit ? g.blocks.filter((b) => b.type !== "gap") : visible;
    if (!blocks.length && !(g.title && titleHit)) return;
    const items = blocks.filter((b) => b.type === "item");
    shownItems += items.filter((b) => !b.depth).length;
    const body = [];
    let list = null;
    for (const b of blocks) {
      if (b.type === "item") {
        if (!list) { list = h("ul", { class: "items" }); body.push(list); }
        list.append(itemEl(b, kind, query));
      } else {
        list = null;
        if (b.type === "code") body.push(h("pre", { text: b.text }));
        else body.push(h("p", {}, ...inline(b.text, query)));
      }
    }
    if (kind === "built" && g.title) {
      const parts = g.title.split(" · ");
      const top = items.filter((b) => !b.depth).length;
      drawn.push(h("details", { class: "release", open: query || gi === firstGroupIndex(groups) ? true : null },
        h("summary", {}, h("b", {}, ...marked(parts[0], query)),
          parts.slice(1).map((x) => [" ", h("span", {}, ...marked(x, query))]),
          " ", h("span", { class: "n num", "aria-label": `${top} built`, text: top })),
        ...body));
    } else {
      if (g.title) drawn.push(h("h4", {}, ...inline(g.title, query)));
      drawn.push(...body);
    }
  });
  return { nodes: kind === "built" && drawn.some((n) => n.tagName === "DETAILS") ? [h("div", { class: "built-grid" }, drawn)] : drawn, shownItems };
}
function firstGroupIndex(groups) { return groups.findIndex((g) => g.title && g.blocks.some((b) => b.type === "item")); }

function legend(c) {
  return h("ul", { class: "legend num" },
    h("li", {}, h("i", { class: "sw built" }), h("b", { text: c.built }), " built"),
    h("li", {}, h("i", { class: "sw left" }), h("b", { text: c.left }), " left"),
    h("li", {}, h("i", { class: "sw test" }), h("b", { text: c.testing }), " to test"),
    h("li", {}, h("i", { class: "sw idea" }), h("b", { text: c.suggestions }), c.suggestions === 1 ? " suggestion" : " suggestions"));
}

function projectEl(p, query) {
  const anchor = `p-${slug(p.file.replace(/\.md$/i, ""))}`;
  const titleHit = query && matches(p.title, query);
  const showAll = !query || titleHit;
  const cols = [];
  let found = 0;
  const ordered = [...p.sections].sort((a, b) => KINDS[a.kind].order - KINDS[b.kind].order);
  for (const s of ordered) {
    const { nodes, shownItems } = sectionBody(s, showAll ? "" : query, showAll);
    found += nodes.length;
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
  const edit = state.repo ? `https://github.com/${state.repo}/edit/${state.branch}/projects/${encodeURIComponent(p.file)}` : null;
  const w = c.planned ? ((c.built / c.planned) * 100).toFixed(2) + "%" : "0%";
  return h("article", { class: "project", id: anchor, "aria-labelledby": `${anchor}-title` },
    h("div", { class: "p-head" },
      h("h2", { id: `${anchor}-title` }, ...marked(p.title, query)),
      p.meta.version ? h("span", { class: "chip signal", text: p.meta.version }) : null,
      link ? h("a", { class: "btn small", href: link, target: "_blank", rel: "noopener noreferrer", text: "Repository ↗" }) : null,
      site ? h("a", { class: "btn small", href: site, target: "_blank", rel: "noopener noreferrer", text: "Site ↗" }) : null,
      edit ? h("a", { class: "btn small", href: edit, target: "_blank", rel: "noopener", title: `Edit projects/${p.file} on GitHub`, text: "Edit" }) : null),
    p.intro.map((b) => b.type === "item"
      ? h("ul", { class: "items" }, itemEl(b, "other", query))
      : b.type === "code" ? h("pre", { text: b.text }) : h("p", { class: "p-vision" }, ...inline(b.text, query))),
    updated || other.length ? h("p", { class: "p-meta" },
      updated ? h("span", { text: `Updated ${formatDate(updated)}` }) : null,
      other.map(([k, v]) => h("span", {}, `${k[0].toUpperCase()}${k.slice(1)}: `, ...inline(v, "")))) : null,
    h("div", { class: "p-progress" },
      h("div", { class: "p-pct num" }, c.pct === null ? "–" : String(c.pct), c.pct === null ? null : h("small", { text: "%" })),
      h("div", { class: "bar", role: "img", "aria-label": `${c.built} built, ${c.left} left` }, h("span", { style: `width:${w}` })),
      legend(c)),
    h("div", { class: "cols" }, cols));
}

function render() {
  const query = state.query;
  const all = { built: 0, left: 0, testing: 0, suggestions: 0 };
  for (const p of state.projects) for (const k of Object.keys(all)) all[k] += p.counts[k];
  all.planned = all.built + all.left;
  const pct = all.planned ? Math.round((all.built / all.planned) * 100) : null;
  const n = state.projects.length;
  const shown = state.projects.map((p) => projectEl(p, query)).filter(Boolean);
  $("#app").replaceChildren(
    h("section", { class: "hero" },
      h("div", { class: "panel" },
        h("h1", { text: "Vision board" }),
        h("p", { class: "lede", text: "Every project in one place: what's built, what's left, what needs testing, and ideas." }),
        h("ul", { class: "jump", "aria-label": "Projects" }, state.projects.map((p) => h("li", {},
          h("a", { href: `#p-${slug(p.file.replace(/\.md$/i, ""))}` }, p.title, h("span", { class: "num", text: p.counts.pct === null ? "" : `${p.counts.pct}%` })))))),
      h("div", { class: "panel" },
        h("p", { class: "eyebrow", text: n === 1 ? "Built so far" : `Built so far, ${n} projects` }),
        h("p", { class: "big num" }, pct === null ? "–" : String(pct), pct === null ? null : h("small", { text: "%" })),
        h("p", { class: "sub num", text: `${all.built} of ${all.planned} planned features are built` }),
        h("div", { class: "bar" }, h("span", { style: `width:${all.planned ? ((all.built / all.planned) * 100).toFixed(2) : 0}%` })),
        legend(all))),
    ...state.problems.map((t) => h("p", { class: "problem", text: t })),
    ...(shown.length ? shown : [h("p", { class: "nothing", text: n ? `Nothing matches “${query}”.` : "No projects yet. Add a Markdown file to the projects folder." })]),
    h("p", { class: "foot" },
      "Each project is a plain Markdown file in ", h("code", { text: "projects/" }),
      ". Edit it in any editor and push, or use Edit to change it on GitHub; the site updates a minute later. ",
      "Progress is built ÷ (built + left)."));
}

// ---------- loading ----------
async function listFiles() {
  // On GitHub Pages the deploy writes projects/index.json.
  try {
    const r = await fetch(`projects/index.json?t=${Date.now()}`, { cache: "no-store" });
    if (r.ok) {
      const j = await r.json();
      if (Array.isArray(j.files)) return j.files.filter((f) => f && typeof f.name === "string");
    }
  } catch { /* fall through */ }
  // On this computer, `python3 -m http.server` lists the folder instead.
  try {
    const r = await fetch(`projects/?t=${Date.now()}`, { cache: "no-store" });
    if (r.ok && (r.headers.get("Content-Type") || "").includes("html")) {
      const page = await r.text();
      const names = [...page.matchAll(/href="([^"?#/]+\.md)"/gi)].map((m) => decodeURIComponent(m[1]));
      return [...new Set(names)].map((name) => ({ name }));
    }
  } catch { /* fall through */ }
  return null;
}

async function load() {
  const files = await listFiles();
  if (!files) {
    state.projects = [];
    state.problems = ["The list of projects couldn't be loaded. On this computer, run python3 -m http.server in the board's folder and open http://127.0.0.1:8000/."];
    return true;
  }
  const wanted = files.filter((f) => /\.md$/i.test(f.name) && !f.name.startsWith("_") && !/^readme\.md$/i.test(f.name));
  const texts = await Promise.allSettled(wanted.map(async (f) => {
    const r = await fetch(`projects/${encodeURIComponent(f.name)}?t=${Date.now()}`, { cache: "no-store" });
    if (!r.ok) throw new Error(`projects/${f.name} couldn't be loaded (${r.status})`);
    return r.text();
  }));
  const signature = texts.map((t) => (t.status === "fulfilled" ? t.value : "!")).join("\u0000") + JSON.stringify(wanted);
  if (signature === state.signature) return false;
  state.signature = signature;
  state.problems = [];
  state.projects = [];
  texts.forEach((t, i) => {
    if (t.status === "fulfilled") state.projects.push({ ...parseProject(t.value, wanted[i].name), updated: wanted[i].updated });
    else state.problems.push(t.reason.message || String(t.reason));
  });
  // The project changed most recently comes first.
  state.projects.sort((a, b) => String(b.meta.updated || b.updated || "").localeCompare(String(a.meta.updated || a.updated || "")) || a.title.localeCompare(b.title));
  return true;
}

// ---------- appearance ----------
const THEMES = ["system", "light", "dark"];
let theme = THEMES.includes(localStorage.getItem("vision-board-theme")) ? localStorage.getItem("vision-board-theme") : "system";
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
    localStorage.setItem("vision-board-theme", theme);
    applyTheme(theme);
  });
  const repo = document.querySelector('meta[name="vision-board-repo"]')?.content || "";
  state.repo = /^[\w.-]+\/[\w.-]+$/.test(repo) ? repo : null;
  state.branch = document.querySelector('meta[name="vision-board-branch"]')?.content || "main";
  if (state.repo) {
    const add = $("#add");
    add.href = `https://github.com/${state.repo}/new/${state.branch}/projects?filename=new-project.md&value=${encodeURIComponent(NEW_PROJECT)}`;
    add.hidden = false;
  }
  const q = $("#q");
  let typing = 0;
  q.addEventListener("input", () => {
    clearTimeout(typing);
    typing = setTimeout(() => { state.query = q.value.trim().toLowerCase(); render(); }, 120);
  });
  q.addEventListener("keydown", (e) => { if (e.key === "Escape") { q.value = ""; state.query = ""; render(); q.blur(); } });
  document.addEventListener("keydown", (e) => {
    const t = e.target;
    if (e.key === "/" && !(t instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) { e.preventDefault(); q.focus(); }
  });
  if (location.protocol === "file:") {
    $("#app").replaceChildren(h("p", { class: "problem", text: "Open this page through a web server: run python3 -m http.server in the board's folder, or use the GitHub Pages site." }));
    return;
  }
  await load();
  render();
  if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
  // Pick up pushes without a reload.
  setInterval(async () => {
    if (document.hidden) return;
    try { if (await load()) render(); } catch { /* try again next time */ }
  }, 60000);
}

start();
