// PipeBuilder
// Copyright (c) 2026 Jesse Gunn. All rights reserved.
// Proprietary and confidential. Copying, modifying or distributing this file, in whole or in part,
// without the written permission of the copyright holder is prohibited. See LICENSE.txt.

const $ = (id) => document.getElementById(id);
const api = window.pipebuilder; // bridge from preload.js

// ---------- Edition (full or demo) ----------
// The demo only has the blocks used by the Bacterial genome assembly pipeline, and making blocks is locked.
const APP = api?.info || {};
const DEMO = !!APP.demo;
const DEMO_ALLOWED = new Set(APP.allowed || []);
document.title = APP.name || "PipeBuilder";
document.querySelector(".titlebar .title").textContent = APP.name || "PipeBuilder";
if (DEMO) {
  document.body.classList.add("demo");
  $("newBlock").textContent = "🔒 New block… (locked in demo)";
  $("binMakeBlock").textContent = "🔒 Make block…";
}

// "Locked in demo" message for features the demo doesn't have
function showLocked(what) {
  $("lockedText").textContent = `${what} is locked in the demo. The full version of PipeBuilder can do this.`;
  $("lockedModal").hidden = false;
  $("lockedOk").focus();
}
const closeLocked = () => { $("lockedModal").hidden = true; };
$("lockedOk").addEventListener("click", closeLocked);
$("helpMenu").addEventListener("click", () => api?.showAbout());

// ---------- Sidebar views (activity bar tabs) ----------
document.querySelectorAll(".activity[data-view]").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".activity[data-view]").forEach((b) => b.classList.toggle("active", b === btn));
    document.querySelectorAll(".sidebar .view").forEach((v) => { v.hidden = v.id !== btn.dataset.view; });
  });
});

// ---------- Tree helpers (Explorer, Channels, Pipelines) ----------
const fileIcon = (name) => {
  if (name.endsWith(".nf")) return "⬢";
  if (name.endsWith(".md")) return "ⓜ";
  if (name.endsWith(".json")) return "{}";
  if (/\.(png|jpe?g|gif|svg|webp|bmp)$/i.test(name)) return "▣";
  if (/\.(r|rmd|qmd)$/i.test(name)) return "Ⓡ";
  if (/\.ipynb$/i.test(name)) return "Ⓙ";
  if (/\.py$/i.test(name)) return "Ⓟ";
  if (/\.(sh|bash)$/i.test(name)) return "$";
  if (/\.(csv|tsv)$/i.test(name)) return "▦";
  if (/\.(ya?ml|config)$/i.test(name)) return "⚙";
  if (/\.html?$/i.test(name)) return "◇";
  return "▤";
};

// One explorer-style row: chevron, icon, name (and optional colour swatch).
// Built with textContent so real file names can't inject HTML.
function treeRow(depth, { chevron = "", icon, name, swatch }) {
  const row = document.createElement("div");
  row.className = "row";
  row.style.paddingLeft = `${8 + depth * 12}px`;
  for (const [cls, text] of [["chevron", chevron], ["icon", icon], ["name", name]]) {
    const span = document.createElement("span");
    span.className = cls;
    span.textContent = text;
    row.appendChild(span);
  }
  if (swatch) {
    const sw = document.createElement("span");
    sw.className = "swatch";
    sw.style.background = swatch;
    row.appendChild(sw);
  }
  return row;
}

function selectRow(row) {
  document.querySelectorAll(".tree .row.selected").forEach((r) => r.classList.remove("selected"));
  row.classList.add("selected");
}

// Make a tree row open/close the <ul> under it.
function makeFolder(li, row, open = false) {
  li.classList.toggle("collapsed", !open);
  row.querySelector(".chevron").textContent = open ? "▾" : "▸";
  row.addEventListener("click", () => {
    const nowOpen = li.classList.toggle("collapsed") === false;
    row.querySelector(".chevron").textContent = nowOpen ? "▾" : "▸";
  });
}

// File rows under a folder; clicking one opens it in a tab.
function fileList(files, depth, onOpen) {
  const ul = document.createElement("ul");
  for (const file of files) {
    const li = document.createElement("li");
    const row = treeRow(depth, { icon: fileIcon(file), name: file });
    row.addEventListener("click", () => { selectRow(row); onOpen(file); });
    li.appendChild(row);
    ul.appendChild(li);
  }
  return ul;
}

// ---------- File explorer ----------
// Folders stay open when the tree is redrawn (after a run, or after adding files)
const openFolders = new Set();
const parentDir = (p) => (p.includes("/") ? p.slice(0, p.lastIndexOf("/")) : "");
const ADD_FILES_HINT = "Drop files here from File Explorer, or Alt+click to add files";
const TREE_DRAG = "application/x-pipebuilder-path"; // a row dragged within the Explorer

function renderTree(nodes, parent, depth = 0) {
  for (const node of nodes) {
    const li = document.createElement("li");
    const isFolder = node.type === "folder";
    const row = treeRow(depth, { chevron: isFolder ? "▸" : "", icon: isFolder ? "📁" : fileIcon(node.name), name: node.name });
    // Where files dropped on (or added from) this row go: the folder itself, or a file's folder
    row.dataset.dest = isFolder ? node.path : parentDir(node.path);
    row.dataset.path = node.path;
    // Drag onto another folder to move it there (Ctrl: copy)
    row.draggable = true;
    row.addEventListener("dragstart", (e) => {
      e.dataTransfer.setData(TREE_DRAG, node.path);
      e.dataTransfer.effectAllowed = "copyMove";
    });
    li.appendChild(row);
    if (isFolder) {
      row.title = `${node.path}\n${ADD_FILES_HINT}`;
      // Alt+click adds files instead of opening/closing (capture runs before makeFolder's listener)
      row.addEventListener("click", (e) => {
        if (!e.altKey) return;
        e.stopImmediatePropagation();
        addFilesWithDialog(node.path);
      }, true);
      makeFolder(li, row, openFolders.has(node.path));
      const ul = document.createElement("ul");
      renderTree(node.children || [], ul, depth + 1);
      li.appendChild(ul);
      row.addEventListener("click", () => {
        selectRow(row);
        if (li.classList.contains("collapsed")) openFolders.delete(node.path); else openFolders.add(node.path);
      });
    } else {
      row.addEventListener("click", (e) => {
        if (e.altKey) { addFilesWithDialog(parentDir(node.path)); return; }
        selectRow(row);
        openFile({ source: "project", path: node.path, name: node.name });
      });
    }
    parent.appendChild(li);
  }
}

function redrawTree(project) {
  const treeEl = $("fileTree");
  treeEl.replaceChildren();
  latestTree = project.tree || [];
  renderTree(project.tree, treeEl);
}

// Copy files into a project folder ("" = the project root), then show them in the tree
async function addFilesToProject(dest, res) {
  if (!res.ok) { flashStatus(`Couldn't add files: ${res.error}`, true); return; }
  if (res.cancelled || !res.added) return;
  // Open the folder (and the folders above it) so the new files are visible
  for (let d = dest; d; d = parentDir(d)) openFolders.add(d);
  const project = await api.refreshProject();
  if (project) redrawTree(project);
  flashStatus(`Added ${res.added} item${res.added === 1 ? "" : "s"} to ${dest || currentProject?.name || "the project"}`);
}
async function addFilesWithDialog(dest) {
  if (!currentProject) return;
  addFilesToProject(dest, await api.chooseAndAddFiles(dest));
}

// Drag and drop from File Explorer: onto a folder (into it), a file (into its folder),
// or the project header / empty space (into the project root)
{
  const section = $("projectSection");
  let highlighted = null;
  const isTreeDrag = (e) => [...(e.dataTransfer?.types || [])].includes(TREE_DRAG);
  const isFileDrag = (e) => !isTreeDrag(e) && [...(e.dataTransfer?.types || [])].includes("Files");
  const dropTarget = (e) => {
    const row = e.target.closest?.("#fileTree .row");
    if (!row) return { dest: "", el: section };
    const dest = row.dataset.dest;
    // Highlight the folder row the files will land in (for a file: its folder's row, or the whole tree at root)
    const folderRow = dest ? [...section.querySelectorAll("#fileTree .row")].find((r) => r.dataset.dest === dest && r.querySelector(".chevron").textContent) : null;
    return { dest, el: folderRow || section };
  };
  const highlight = (el) => {
    if (highlighted === el) return;
    highlighted?.classList.remove("drop-target");
    highlighted = el;
    el?.classList.add("drop-target");
  };
  section.addEventListener("dragover", (e) => {
    if (!(isFileDrag(e) || isTreeDrag(e)) || !currentProject) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = isTreeDrag(e) && !e.ctrlKey ? "move" : "copy";
    highlight(dropTarget(e).el);
  });
  section.addEventListener("dragleave", (e) => {
    if (!section.contains(e.relatedTarget)) highlight(null);
  });
  section.addEventListener("drop", async (e) => {
    if (isTreeDrag(e) && currentProject) {
      e.preventDefault();
      highlight(null);
      const src = e.dataTransfer.getData(TREE_DRAG);
      const { dest } = dropTarget(e);
      if (!src || underPath(dest, src) || (!e.ctrlKey && parentDir(src) === dest)) return; // dropped where it already is, or on itself
      const saved = treeClipboard;
      treeClipboard = { rel: src, mode: e.ctrlKey ? "copy" : "move" };
      await pasteInto(dest);
      if (saved && saved.rel !== src) treeClipboard = saved; // dragging doesn't replace what was cut or copied
      markCutRow();
      return;
    }
    if (!isFileDrag(e) || !currentProject) return;
    e.preventDefault();
    highlight(null);
    const { dest } = dropTarget(e);
    const paths = [...e.dataTransfer.files].map((f) => api.pathForFile(f)).filter(Boolean);
    if (!paths.length) { flashStatus("Only files and folders from your computer can be dropped here", true); return; }
    addFilesToProject(dest, await api.addFiles(dest, paths));
  });
  // Alt+click on the project name or empty space below the tree adds files to the project root
  section.addEventListener("click", (e) => {
    if (!e.altKey || !currentProject || e.target.closest("#fileTree .row")) return;
    addFilesWithDialog("");
  });
}

// ---------- Make file ----------
// "+ Make file" (or right-clicking a row) lists common file types. The new name is typed into the tree,
// in the selected folder (a selected file: its folder; nothing selected: the project root).
let latestTree = []; // the project's files as last shown, to suggest names that aren't taken
const today = () => new Date().toISOString().slice(0, 10);
const FILE_TEMPLATES = [
  { id: "folder", label: "Folder", icon: "📁", name: "new_folder", folder: true },
  "-",
  { id: "txt", label: "Text file", ext: ".txt", name: "notes.txt", content: "" },
  { id: "md", label: "Markdown", ext: ".md", name: "README.md", content: () => "# Title\n\n" },
  "-",
  { id: "r", label: "R script", ext: ".R", name: "script.R",
    content: () => `# ${today()}\n# What this script does:\n\nlibrary(tidyverse)\n\n` },
  { id: "rmd", label: "R Markdown", ext: ".Rmd", name: "analysis.Rmd",
    content: () => `---\ntitle: "Analysis"\nauthor: ""\ndate: "${today()}"\noutput: html_document\n---\n\n` +
      "```{r setup, include=FALSE}\nknitr::opts_chunk$set(echo = TRUE)\nlibrary(tidyverse)\n```\n\n## Introduction\n\n" +
      "```{r}\n\n```\n" },
  { id: "qmd", label: "Quarto document", ext: ".qmd", name: "report.qmd",
    content: () => `---\ntitle: "Report"\nformat: html\n---\n\n## Introduction\n\n\`\`\`{r}\n\n\`\`\`\n` },
  "-",
  { id: "py", label: "Python script", ext: ".py", name: "script.py",
    content: () => '#!/usr/bin/env python3\n"""What this script does."""\n\nimport argparse\n\n\n' +
      'def main():\n    parser = argparse.ArgumentParser(description=__doc__)\n    args = parser.parse_args()\n\n\n' +
      'if __name__ == "__main__":\n    main()\n' },
  { id: "ipynb", label: "Jupyter notebook", ext: ".ipynb", name: "notebook.ipynb",
    content: () => JSON.stringify({
      cells: [{ cell_type: "code", execution_count: null, id: Math.random().toString(16).slice(2, 10).padEnd(8, "0"),
        metadata: {}, outputs: [], source: [] }],
      metadata: { kernelspec: { display_name: "Python 3", language: "python", name: "python3" }, language_info: { name: "python" } },
      nbformat: 4, nbformat_minor: 5,
    }, null, 1) + "\n" },
  "-",
  { id: "sh", label: "Shell script", ext: ".sh", name: "run.sh", content: () => "#!/bin/bash\nset -euo pipefail\n\n" },
  { id: "nf", label: "Nextflow script", ext: ".nf", name: "workflow.nf",
    content: () => "#!/usr/bin/env nextflow\n\nprocess EXAMPLE {\n    input:\n    path x\n\n    output:\n    path 'out.txt'\n\n" +
      "    script:\n    \"\"\"\n    cat $x > out.txt\n    \"\"\"\n}\n\nworkflow {\n}\n" },
  { id: "config", label: "Nextflow config", ext: ".config", name: "custom.config",
    content: () => "// Extra settings. Use it with: nextflow run main.nf -c custom.config\n\nprocess {\n}\n" },
  "-",
  { id: "csv", label: "CSV table", ext: ".csv", name: "samplesheet.csv", content: () => "sample,fastq_1,fastq_2\n" },
  { id: "tsv", label: "TSV table", ext: ".tsv", name: "table.tsv", content: "" },
  { id: "json", label: "JSON", ext: ".json", name: "data.json", content: () => "{\n}\n" },
  { id: "yml", label: "YAML", ext: ".yml", name: "config.yml", content: "" },
  "-",
  { id: "conda", label: "Conda environment", ext: ".yml", name: "environment.yml",
    content: () => "name: myenv\nchannels:\n  - conda-forge\n  - bioconda\ndependencies:\n  - python=3.12\n" },
  { id: "docker", label: "Dockerfile", ext: "", name: "Dockerfile",
    content: () => "FROM mambaorg/micromamba:latest\n\n# RUN micromamba install -y -n base -c conda-forge -c bioconda <tools> && micromamba clean -a -y\n" },
  { id: "gitignore", label: ".gitignore", ext: "", name: ".gitignore",
    content: () => "# Nextflow\nwork/\n.nextflow/\n.nextflow.log*\n\n# Results and caches\nresults/\n__pycache__/\n.ipynb_checkpoints/\n.Rhistory\n.RData\n" },
  "-",
  { id: "other", label: "Other file…", icon: "▤", ext: "", name: "untitled", content: "", hint: "type the name with any extension" },
];

// Children of a project folder ("" = root) in the tree as last shown
function folderChildren(rel) {
  let nodes = latestTree;
  for (const part of rel ? rel.split("/") : []) {
    nodes = nodes.find((n) => n.type === "folder" && n.name === part)?.children;
    if (!nodes) return [];
  }
  return nodes;
}
// "script.R" -> "script_2.R" … if the name is taken
function freeName(rel, name) {
  const taken = new Set(folderChildren(rel).map((n) => n.name.toLowerCase()));
  if (!taken.has(name.toLowerCase())) return name;
  const dot = name.lastIndexOf(".");
  const [base, ext] = dot > 0 ? [name.slice(0, dot), name.slice(dot)] : [name, ""];
  for (let n = 2; ; n++) if (!taken.has(`${base}_${n}${ext}`.toLowerCase())) return `${base}_${n}${ext}`;
}

// The folder new files go in: the selected row's folder, or the root
const selectedFolder = () => document.querySelector("#fileTree .row.selected")?.dataset.dest ?? "";

const makeMenu = document.createElement("div");
makeMenu.className = "make-menu";
makeMenu.hidden = true;
document.body.appendChild(makeMenu);

// A small menu at (x, y). items: "-" (a line) or { label, icon, hint, title, disabled, action }
function showMenu(x, y, titleText, items) {
  makeMenu.replaceChildren();
  const title = document.createElement("div");
  title.className = "make-menu-title";
  title.textContent = titleText;
  makeMenu.appendChild(title);
  for (const it of items) {
    if (it === "-") { makeMenu.appendChild(Object.assign(document.createElement("div"), { className: "make-menu-sep" })); continue; }
    const item = document.createElement("div");
    item.className = `make-menu-item${it.disabled ? " disabled" : ""}`;
    const icon = Object.assign(document.createElement("span"), { className: "mm-icon", textContent: it.icon || "" });
    const label = Object.assign(document.createElement("span"), { className: "mm-label", textContent: it.label });
    const hint = Object.assign(document.createElement("span"), { className: "mm-ext", textContent: it.hint || "" });
    item.append(icon, label, hint);
    if (it.title) item.title = it.title;
    if (!it.disabled) item.addEventListener("click", () => { closeMakeMenu(); it.action(); });
    makeMenu.appendChild(item);
  }
  makeMenu.hidden = false;
  makeMenu.style.left = "0px";
  makeMenu.style.top = "0px";
  // Keep it on screen
  const r = makeMenu.getBoundingClientRect();
  makeMenu.style.left = `${Math.max(4, Math.min(x, window.innerWidth - r.width - 4))}px`;
  makeMenu.style.top = `${Math.max(4, Math.min(y, window.innerHeight - r.height - 4))}px`;
}
function openMakeMenu(x, y, dest) {
  showMenu(x, y, `Make in ${dest || currentProject?.name || "project"}/`, FILE_TEMPLATES.map((t) => t === "-" ? "-" : {
    icon: t.icon || fileIcon(t.name),
    label: t.label,
    hint: t.folder ? "" : t.ext || (t.id === "other" ? "" : t.name),
    title: t.hint ? `${t.label}: ${t.hint}` : `New ${t.name}`,
    action: () => startMakeFile(dest, t),
  }));
}
function closeMakeMenu() { makeMenu.hidden = true; }
document.addEventListener("mousedown", (e) => {
  if (!makeMenu.hidden && !makeMenu.contains(e.target) && e.target !== $("makeFileBtn")) closeMakeMenu();
});
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !makeMenu.hidden) closeMakeMenu(); });
window.addEventListener("blur", closeMakeMenu);

$("makeFileBtn").addEventListener("click", (e) => {
  e.stopPropagation();
  if (!makeMenu.hidden) return closeMakeMenu();
  const r = e.currentTarget.getBoundingClientRect();
  openMakeMenu(r.left, r.bottom + 2, selectedFolder());
});
// ---------- Explorer right-click menu: open, new, cut/copy/paste, duplicate, rename, delete, paths ----------
let treeClipboard = null; // { rel, mode: "copy" | "move" } from Copy / Cut
const isFolderRow = (row) => !!row.querySelector(".chevron")?.textContent;
const underPath = (p, rel) => p === rel || p.startsWith(rel + "/");
const fullProjectPath = (rel) => `${currentProject?.path || ""}${rel ? "\\" + rel.replace(/\//g, "\\") : ""}`;
const treeRowFor = (rel) => [...document.querySelectorAll("#fileTree .row")].find((r) => r.dataset.path === rel);

$("projectSection").addEventListener("contextmenu", (e) => {
  if (!currentProject || e.target.closest(".make-input")) return;
  e.preventDefault();
  const row = e.target.closest("#fileTree .row");
  if (row && row.dataset.path) { selectRow(row); openItemMenu(e.clientX, e.clientY, row); return; }
  // Empty space or the project name: the project folder
  showMenu(e.clientX, e.clientY, `${currentProject.name}/`, [
    { icon: "+", label: "New file or folder…", action: () => openMakeMenu(e.clientX, e.clientY, "") },
    { icon: "⎘", label: "Paste", hint: "Ctrl+V", disabled: !treeClipboard, title: pasteTitle(""), action: () => pasteInto("") },
    "-",
    { icon: "↗", label: "Reveal in File Explorer", action: () => api.revealProjectItem("") },
    { icon: "⟳", label: "Refresh", action: () => refreshTree() },
    { icon: "⧉", label: "Copy path", action: () => copyPath("") },
  ]);
});

function pasteTitle(dest) {
  return treeClipboard ? `${treeClipboard.mode === "move" ? "Move" : "Copy"} ${treeClipboard.rel} into ${dest || currentProject?.name || "the project"}/` : "Cut or copy something first";
}

function openItemMenu(x, y, row) {
  const rel = row.dataset.path;
  const folder = isFolderRow(row);
  const name = rel.split("/").pop();
  const dest = row.dataset.dest; // a folder: itself; a file: its folder
  showMenu(x, y, rel + (folder ? "/" : ""), [
    !folder && { icon: "▤", label: "Open", action: () => { selectRow(row); openFile({ source: "project", path: rel, name }); } },
    !folder && { icon: "↗", label: "Open outside", title: "Open in the program Windows uses for it (scripts open in a text editor, never run)",
      action: () => openOutside(rel, name, isFileDirty(fileTabs.get(`file:project:${rel}`))) },
    { icon: "📂", label: "Reveal in File Explorer", action: () => api.revealProjectItem(rel) },
    "-",
    { icon: "+", label: folder ? "New file or folder in here…" : "New file or folder…", action: () => openMakeMenu(x, y, dest) },
    "-",
    { icon: "✂", label: "Cut", hint: "Ctrl+X", title: "Then Paste in another folder to move it", action: () => setTreeClipboard(rel, "move") },
    { icon: "⧉", label: "Copy", hint: "Ctrl+C", action: () => setTreeClipboard(rel, "copy") },
    { icon: "⎘", label: "Paste", hint: "Ctrl+V", disabled: !treeClipboard, title: pasteTitle(dest), action: () => pasteInto(dest) },
    { icon: "❐", label: "Duplicate", hint: "Ctrl+D", action: () => duplicateItem(rel) },
    "-",
    { icon: "✎", label: "Rename…", hint: "F2", action: () => startRename(row) },
    { icon: "🗑", label: "Delete", hint: "Delete", title: "Move it to the Recycle Bin", action: () => deleteItem(rel, folder) },
    "-",
    { icon: "", label: "Copy path", hint: "Shift+Alt+C", action: () => copyPath(rel) },
    { icon: "", label: "Copy relative path", action: () => copyPath(rel, true) },
  ].filter(Boolean));
}

async function copyPath(rel, relative = false) {
  const text = relative ? rel : fullProjectPath(rel);
  await api.copyText(text);
  flashStatus(`Copied ${text}`);
}

function setTreeClipboard(rel, mode) {
  treeClipboard = { rel, mode };
  markCutRow();
  flashStatus(mode === "move" ? `Cut ${rel}: right-click a folder and Paste to move it there.` : `Copied ${rel}: right-click a folder and Paste.`);
}
function markCutRow() {
  document.querySelectorAll("#fileTree .row.cut").forEach((r) => r.classList.remove("cut"));
  if (treeClipboard?.mode === "move") treeRowFor(treeClipboard.rel)?.classList.add("cut");
}

async function refreshTree(select) {
  const project = await api.refreshProject();
  if (project) redrawTree(project);
  markCutRow();
  if (select) {
    const row = treeRowFor(select);
    if (row) { selectRow(row); row.scrollIntoView({ block: "nearest" }); }
  }
}

// After a rename or move: open tabs, open folders and the Bins list follow the new path. newRel null: deleted.
function afterPathChange(oldRel, newRel) {
  for (const [key, entry] of [...fileTabs]) {
    const p = entry.src?.source === "project" ? entry.src.path.replace(/\\/g, "/") : null;
    if (!p || !underPath(p, oldRel)) continue;
    const tab = findTab(key);
    if (newRel === null || fileKind(newRel + p.slice(oldRel.length)) !== entry.kind) {
      // Deleted, or the extension changed what kind of file it is: close the tab (and reopen it, if renamed)
      const wasShown = shownFile === entry;
      if (newRel === null) { entry.saved = entry.content; entry.cellsPending = false; }
      if (!isFileDirty(entry)) {
        closeTab(tab);
        if (newRel !== null && wasShown) { const np = newRel + p.slice(oldRel.length); openFile({ source: "project", path: np, name: np.split("/").pop() }); }
        continue;
      }
    }
    const np = newRel + p.slice(oldRel.length);
    entry.src = { ...entry.src, path: np, name: np.split("/").pop() };
    entry.title = np;
    entry.key = `file:project:${np}`;
    if (entry.viewUrl) { entry.viewUrl = viewUrl(entry.src); entry.stamp = Date.now(); }
    if (entry.note && entry.note.includes(fullProjectPath(oldRel))) entry.note = fullProjectPath(np);
    fileTabs.delete(key);
    fileTabs.set(entry.key, entry);
    if (tab) {
      tab.dataset.key = entry.key;
      tab.title = np;
      tab.querySelector(".tab-label").textContent = entry.src.name;
    }
    if (shownFile === entry) showFileView(entry);
  }
  for (const f of [...openFolders]) {
    if (!underPath(f, oldRel)) continue;
    openFolders.delete(f);
    if (newRel !== null) openFolders.add(newRel + f.slice(oldRel.length));
  }
  if (treeClipboard && underPath(treeClipboard.rel, oldRel)) {
    treeClipboard = newRel === null ? null : { ...treeClipboard, rel: newRel + treeClipboard.rel.slice(oldRel.length) };
  }
  if (underPath(oldRel, "bin") || oldRel === "bin" || (newRel && underPath(newRel, "bin"))) loadBins();
}

async function pasteInto(dest) {
  if (!treeClipboard) return;
  const { rel, mode } = treeClipboard;
  const res = await api.pasteProjectItem(rel, dest, mode);
  if (!res?.ok) { flashStatus(`Couldn't ${mode === "move" ? "move" : "copy"} ${rel}: ${res?.error}`, true); return; }
  if (mode === "move") {
    treeClipboard = null;
    if (!res.unchanged) afterPathChange(rel, res.path);
  }
  for (let d = dest; d; d = parentDir(d)) openFolders.add(d);
  await refreshTree(res.path);
  flashStatus(res.unchanged ? `${rel} is already in that folder.` : `${mode === "move" ? "Moved" : "Copied"} ${rel} to ${res.path}`);
}

async function duplicateItem(rel) {
  const res = await api.pasteProjectItem(rel, parentDir(rel), "copy");
  if (!res?.ok) { flashStatus(`Couldn't duplicate ${rel}: ${res?.error}`, true); return; }
  await refreshTree(res.path);
  flashStatus(`Made ${res.path}`);
}

async function deleteItem(rel, folder) {
  const unsaved = [...fileTabs.values()].some((e) => e.src?.source === "project" && underPath(e.src.path.replace(/\\/g, "/"), rel) && isFileDirty(e));
  const what = folder ? `the folder ${rel}/ and everything in it` : rel;
  if (!window.confirm(`Move ${what} to the Recycle Bin?${unsaved ? "\n\nIt has unsaved changes open in a tab: those will be lost." : ""}`)) return;
  const res = await api.trashProjectItem(rel);
  if (!res?.ok) { flashStatus(`Couldn't delete ${rel}: ${res?.error}`, true); return; }
  afterPathChange(rel, null);
  await refreshTree();
  flashStatus(`Moved ${rel} to the Recycle Bin.`);
}

// Rename in place: the name becomes a text box. Enter renames, Esc cancels.
function startRename(row) {
  if (!row?.dataset.path || row.querySelector(".make-input")) return;
  const rel = row.dataset.path;
  const nameEl = row.querySelector(".name");
  const old = nameEl.textContent;
  const input = document.createElement("input");
  input.className = "make-input";
  input.spellcheck = false;
  input.value = old;
  nameEl.replaceWith(input);
  const err = document.createElement("div");
  err.className = "make-error";
  err.style.paddingLeft = row.style.paddingLeft;
  err.hidden = true;
  row.after(err);
  const wasDraggable = row.draggable;
  row.draggable = false;
  input.focus();
  const dot = old.lastIndexOf(".");
  input.setSelectionRange(0, isFolderRow(row) || dot <= 0 ? old.length : dot);
  let busy = false, done = false;
  const finish = () => {
    if (done) return;
    done = true;
    input.replaceWith(nameEl);
    err.remove();
    row.draggable = wasDraggable;
  };
  ["click", "mousedown", "dblclick"].forEach((t) => input.addEventListener(t, (e) => e.stopPropagation()));
  input.addEventListener("input", () => { err.hidden = true; input.classList.remove("bad"); });
  input.addEventListener("blur", () => setTimeout(() => { if (!busy) finish(); }, 150));
  input.addEventListener("keydown", async (e) => {
    e.stopPropagation();
    if (e.key === "Escape") { e.preventDefault(); busy = false; finish(); $("fileTree").focus(); return; }
    if (e.key !== "Enter" || busy) return;
    e.preventDefault();
    const name = input.value.trim();
    if (name === old) { finish(); return; }
    busy = true;
    const res = await api.renameProjectItem(rel, name);
    if (!res?.ok) {
      busy = false;
      err.textContent = res?.error || "Couldn't rename it.";
      err.hidden = false;
      input.classList.add("bad");
      input.focus();
      return;
    }
    done = true;
    afterPathChange(rel, res.path);
    await refreshTree(res.path);
    $("fileTree").focus();
    flashStatus(`Renamed ${old} to ${res.path.split("/").pop()}`);
  });
}

// Keys in the Explorer (click a row first): F2, Delete, Ctrl+X / C / V / D, Shift+Alt+C, Enter
$("fileTree").tabIndex = -1;
$("fileTree").addEventListener("keydown", (e) => {
  if (e.target !== $("fileTree") || !currentProject) return;
  const row = document.querySelector("#fileTree .row.selected");
  const rel = row?.dataset.path;
  const key = e.key.toLowerCase();
  let handled = true;
  if (e.key === "F2" && rel) startRename(row);
  else if (e.key === "Delete" && rel) deleteItem(rel, isFolderRow(row));
  else if (e.ctrlKey && !e.shiftKey && key === "x" && rel) setTreeClipboard(rel, "move");
  else if (e.ctrlKey && !e.shiftKey && key === "c" && rel) setTreeClipboard(rel, "copy");
  else if (e.ctrlKey && !e.shiftKey && key === "v") pasteInto(row ? row.dataset.dest : "");
  else if (e.ctrlKey && !e.shiftKey && key === "d" && rel) duplicateItem(rel);
  else if (e.shiftKey && e.altKey && key === "c" && rel) copyPath(rel);
  else if (e.key === "Enter" && row) row.click();
  else handled = false;
  if (handled) { e.preventDefault(); e.stopPropagation(); }
});

// Type the new name in the tree, at the top of the folder it goes in. Enter makes it, Esc cancels.
function startMakeFile(dest, t) {
  document.querySelector("#fileTree .make-new")?.remove();
  // Open the folder (and those above it) so the name box is visible
  let ul = $("fileTree"), depth = 0;
  for (let d = dest; d; d = parentDir(d)) openFolders.add(d);
  if (dest) {
    const row = [...document.querySelectorAll("#fileTree .row")].find((r) => r.dataset.dest === dest && r.querySelector(".chevron").textContent);
    if (!row) return;
    for (let li = row.parentElement; li && li.id !== "fileTree"; li = li.parentElement.closest("li")) {
      li.classList.remove("collapsed");
      const ch = li.querySelector(":scope > .row .chevron");
      if (ch) ch.textContent = "▾";
    }
    ul = row.parentElement.querySelector(":scope > ul");
    depth = dest.split("/").length;
  }
  const li = document.createElement("li");
  li.className = "make-new";
  const row = treeRow(depth, { icon: t.icon || fileIcon(t.name), name: "" });
  const input = document.createElement("input");
  input.className = "make-input";
  input.spellcheck = false;
  input.value = freeName(dest, t.name);
  row.querySelector(".name").replaceWith(input);
  const err = document.createElement("div");
  err.className = "make-error";
  err.style.paddingLeft = `${28 + depth * 12}px`;
  err.hidden = true;
  li.append(row, err);
  ul.prepend(li);
  input.focus();
  // Select the name without its extension, so typing replaces just that
  const dot = input.value.lastIndexOf(".");
  input.setSelectionRange(0, t.folder || t.id === "other" || dot <= 0 ? input.value.length : dot);
  li.scrollIntoView({ block: "nearest" });

  let busy = false;
  const cancel = () => { if (!busy) li.remove(); };
  input.addEventListener("keydown", async (e) => {
    e.stopPropagation(); // the app's shortcuts (Delete, Ctrl+S…) don't apply while typing a name
    if (e.key === "Escape") { e.preventDefault(); busy = false; li.remove(); return; }
    if (e.key !== "Enter" || busy) return;
    e.preventDefault();
    let name = input.value.trim().replace(/\\/g, "/");
    // Typed without the extension? Add the template's.
    if (t.ext && !t.folder && !/\.[^./]+$/.test(name.split("/").pop())) name += t.ext;
    busy = true;
    const content = typeof t.content === "function" ? t.content() : (t.content ?? "");
    const res = await api.makeProjectFile(dest, name, content, !!t.folder);
    if (!res?.ok) {
      busy = false;
      err.textContent = res?.error || "Couldn't make it.";
      err.hidden = false;
      input.classList.add("bad");
      input.focus();
      return;
    }
    for (let d = parentDir(res.path); d; d = parentDir(d)) openFolders.add(d);
    if (t.folder) openFolders.add(res.path);
    const project = await api.refreshProject();
    if (project) redrawTree(project);
    const made = [...document.querySelectorAll("#fileTree .row")].find((r) => r.dataset.path === res.path);
    if (made) { selectRow(made); made.scrollIntoView({ block: "nearest" }); }
    flashStatus(`Made ${res.path}${t.folder ? "/" : ""}`);
    if (!t.folder) openFile({ source: "project", path: res.path, name: res.path.split("/").pop() });
  });
  input.addEventListener("input", () => { err.hidden = true; input.classList.remove("bad"); });
  input.addEventListener("blur", () => setTimeout(cancel, 150));
}

// Show a project folder in the explorer, or the empty state when project is null.
let currentProject = null;
function showProject(project) {
  currentProject = project;
  $("projectSection").hidden = !project;
  $("noProject").hidden = !!project;
  const treeEl = $("fileTree");
  treeEl.replaceChildren();
  // Project file tabs belong to the previous project
  [...tabsEl.querySelectorAll('.tab[data-key^="file:project:"]')].forEach(closeTab);
  // So do scripts in bin/ (closing asks first if one has unsaved changes)
  [...tabsEl.querySelectorAll('.tab[data-key^="bin:"]')].forEach(closeTab);
  loadBins();
  // Blocks made with New block… live in the project
  projectBlocksReady = loadProjectBlocks();
  $("newBlock").disabled = !project && !DEMO;
  $("newBlock").title = DEMO
    ? "Locked in demo: making your own blocks needs the full version of PipeBuilder."
    : project
      ? `Make your own block. It's saved in ${project.name}/blocks/.`
      : "Open or create a project first: new blocks are saved in the project folder.";
  if (!project) return;
  const header = $("projectName");
  header.textContent = `▾ ${project.name.toUpperCase()}`;
  header.title = `${project.path}\n${ADD_FILES_HINT} to the project folder`;
  openFolders.clear();
  latestTree = project.tree || [];
  renderTree(project.tree, treeEl);
}

async function openProject() {
  const project = await api.openProject();
  if (project) { showProject(project); openProjectPipeline(); }
}

// ---------- Tabs ----------
// Each tab has a data-key: "pipeline" (pinned), "block:<id>" or "file:<source>:<path>".
const tabsEl = $("tabs");
const pipelineTab = tabsEl.querySelector('[data-key="pipeline"]');
const fileTabs = new Map(); // key -> { title, note, content, error }
let currentView = "pipeline"; // "pipeline" | "block" | "file"

function findTab(key) { return [...tabsEl.children].find((t) => t.dataset.key === key); }

function makeTab(key, label, tooltip) {
  const tab = document.createElement("div");
  tab.className = "tab";
  tab.dataset.key = key;
  tab.title = tooltip || label;
  const text = document.createElement("span");
  text.className = "tab-label";
  text.textContent = label;
  const close = document.createElement("span");
  close.className = "close";
  close.textContent = "×";
  close.title = "Close";
  tab.append(text, close);
  tabsEl.appendChild(tab);
  return tab;
}

function activateTab(tab) {
  tab = tab || pipelineTab;
  [...tabsEl.children].forEach((t) => t.classList.toggle("active", t === tab));
  tab.scrollIntoView({ block: "nearest", inline: "nearest" });
  const key = tab.dataset.key;
  if (key.startsWith("block:")) {
    const block = blocks.find((b) => `block:${b.id}` === key);
    if (block) return showBlockEditor(block);
  }
  if (key.startsWith("file:") && fileTabs.has(key)) return showFileView(fileTabs.get(key));
  if (key.startsWith("bin:") && binTabs.has(key)) return showBinEditor(binTabs.get(key));
  showPipeline();
}

function closeTab(tab) {
  if (!tab || tab === pipelineTab) return; // the pipeline tab is pinned
  const bin = binTabs.get(tab.dataset.key);
  if (bin && bin.text !== bin.saved && !window.confirm(`bin/${bin.name} has unsaved changes. Close it and lose them?`)) return;
  if (bin) { binTabs.delete(tab.dataset.key); if (shownBin === bin) shownBin = null; }
  const file = fileTabs.get(tab.dataset.key);
  if (isFileDirty(file) && !window.confirm(`${file.title} has unsaved changes. Close it and lose them?`)) return;
  if (file && shownFile === file) shownFile = null;
  // Stop a closed HTML report's scripts
  if (file?.kind === "html" && $("fileFrame").dataset.url?.startsWith(file.viewUrl + "?")) {
    $("fileFrame").dataset.url = "";
    $("fileFrame").src = "about:blank";
  }
  const wasActive = tab.classList.contains("active");
  fileTabs.delete(tab.dataset.key);
  tab.remove();
  if (wasActive) activateTab(tabsEl.lastElementChild);
}

tabsEl.addEventListener("click", (e) => {
  const tab = e.target.closest(".tab");
  if (!tab) return;
  if (e.target.classList.contains("close")) closeTab(tab);
  else activateTab(tab);
});
// With the scrollbar hidden, the mouse wheel scrolls the tabs sideways
tabsEl.addEventListener("wheel", (e) => {
  if (tabsEl.scrollWidth <= tabsEl.clientWidth) return;
  e.preventDefault();
  tabsEl.scrollLeft += Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
}, { passive: false });
// Middle-click closes a tab, like most editors
tabsEl.addEventListener("auxclick", (e) => { if (e.button === 1) closeTab(e.target.closest(".tab")); });

function setView(view) {
  currentView = view;
  $("workspace").hidden = view !== "pipeline";
  $("scriptEditor").hidden = view !== "block";
  $("fileViewer").hidden = view !== "file";
  $("binEditor").hidden = view !== "bin";
  // The right panel (selection, blocks) is only for the grid: files and block scripts get the full width
  $("toolpanel").hidden = view !== "pipeline";
  document.querySelector('.splitter[data-target="toolpanel"]').hidden = view !== "pipeline";
  if (view !== "bin") [...$("binList").children].forEach((li) => li.classList.remove("active"));
}

function showPipeline() {
  setView("pipeline");
  resizeCanvas();
}

const lineNumbers = (text) => Array.from({ length: text.split("\n").length }, (_, i) => i + 1).join("\n");

// ---------- File tabs ----------
// src: { source: "project", path, name } | { source: "channels" | "pipelines", parts: [...] }
// Project files can be edited and saved (Ctrl+S); library files (channels, pipelines) are read-only.

// What to know before editing a project file that PipeBuilder writes itself
function projectFileNote(rel, content, fullPath) {
  const r = rel.replace(/\\/g, "/");
  if (r === "main.nf" && content.includes("// Generated by PipeBuilder")) {
    return "PipeBuilder rewrites main.nf from the grid each time you run the pipeline, so edits here are replaced. Change the grid instead.";
  }
  if (/^modules\/b\d+_[^/]+\/main\.nf$/.test(r)) {
    return "Rewritten from the block's script on each run. To change it, right-click the block on the grid and edit its script.";
  }
  if (r === "nextflow.config" && content.includes("// >>> PipeBuilder:")) {
    return "The section between the PipeBuilder marker lines holds the File blocks' paths. Paths you change there are copied onto the File blocks when you save, and the section is rewritten on each run, so anything else added inside it is deleted. Put your own settings above the >>> line: the rest of the file is yours.";
  }
  if (r.startsWith(".pipebuilder/")) return "PipeBuilder's own working file: it may be rewritten on the next run.";
  return fullPath || "";
}
async function openFile(src) {
  const rel = src.source === "project" ? src.path : src.parts.join("/");
  // Scripts in bin/ open in the editor rather than read-only
  const binMatch = src.source === "project" && rel.replace(/\\/g, "/").match(/^bin\/([^/]+)$/);
  if (binMatch && binMatch[1] !== ".gitkeep") return openBin(binMatch[1]);
  const key = `file:${src.source}:${rel}`;
  const existing = findTab(key);
  if (existing) return activateTab(existing);

  // Pictures are only shown; HTML and SVG get a preview plus their text
  const kind = fileKind(rel);
  const res = kind === "image" ? { ok: true, content: null }
    : src.source === "project" ? await api.readProjectFile(src.path)
    : await api.readLibraryFile(src.source, src.parts);
  const notes = {
    project: res.path || "",
    channels: "Base channel module (read-only). To change one block's script, right-click that block on the grid.",
    pipelines: "Pre-made pipeline file (read-only). Drag the pipeline from the sidebar onto the grid to use it.",
  };
  // Text areas use \n line ends: remember the file's own (\r\n on Windows) to save it the same way
  const raw = res.ok ? res.content : null;
  const content = raw === null ? null : raw.replace(/\r\n/g, "\n");
  const editable = src.source === "project" && raw !== null;
  const viewable = kind !== "text";
  const entry = {
    title: rel,
    kind,
    viewUrl: viewable ? viewUrl(src) : null,
    stamp: Date.now(), // changed on Reload and Save so the preview loads the file again
    note: kind === "image" ? (src.source === "project" ? "Click the picture to switch between fit to window and full size." : notes[src.source])
      : src.source === "project" && raw !== null ? projectFileNote(rel, content, res.path) : notes[src.source],
    content,
    saved: content,
    eol: raw && raw.includes("\r\n") ? "\r\n" : "\n",
    editable,
    key,
    // A file too large to show as text can still be previewed
    error: res.ok || viewable ? null : res.error,
    sourceError: res.ok ? null : res.error,
    src,
    isMd: kind === "md",
  };
  fileTabs.set(key, entry);
  // Short label: the last two path parts, e.g. "fastqc/main.nf"
  const label = src.source === "project" ? src.name : src.parts.slice(-2).join("/");
  activateTab(makeTab(key, label, src.source === "project" ? rel : `${src.source}/${rel}`));
}

let shownFile = null; // the file tab's entry on screen

// "image" (shown only), "html" / "svg" (preview + text), "md" (formatted + text) or "text"
function fileKind(rel) {
  const ext = (rel.match(/\.([^./\\]+)$/)?.[1] || "").toLowerCase();
  if (["png", "jpg", "jpeg", "gif", "webp", "bmp", "ico"].includes(ext)) return "image";
  if (["html", "htm"].includes(ext)) return "html";
  if (ext === "svg") return "svg";
  if (["md", "markdown"].includes(ext)) return "md";
  if (ext === "ipynb") return "ipynb";
  if (["rmd", "qmd", "rmarkdown"].includes(ext)) return "rmd";
  return "text";
}
// The pbview:// address main.js serves the file at
function viewUrl(src) {
  const parts = src.source === "project" ? src.path.split(/[\\/]/) : src.parts;
  return `pbview://${src.source}/${parts.filter(Boolean).map(encodeURIComponent).join("/")}`;
}

function showFileView(entry) {
  setView("file");
  shownFile = entry;
  $("fileTitle").textContent = entry.title;
  $("fileNote").textContent = entry.error || entry.note;
  $("fileNote").classList.toggle("error", !!entry.error);
  const text = entry.content ?? (entry.sourceError && entry.kind !== "image" ? entry.sourceError : "");
  $("fileText").value = text;
  $("fileText").readOnly = !entry.editable;
  $("fileGutter").textContent = entry.content === null ? "" : lineNumbers(text);
  $("fileText").scrollTop = 0;
  updateFileState();
  const cells = isCellKind(entry.kind) && entry.content !== null;
  const toggle = (entry.isMd && entry.content !== null) || entry.kind === "html" || entry.kind === "svg" || cells;
  $("fileModeToggle").hidden = !toggle;
  const previewBtn = $("fileModeToggle").querySelector('[data-mode="preview"]');
  previewBtn.textContent = cells ? "Cells" : "Preview";
  previewBtn.title = cells ? "Edit the file cell by cell (Ctrl+Shift+V)" : "Show the file as it looks (Ctrl+Shift+V)";
  $("fileReload").hidden = !entry.viewUrl;
  $("fileOutside").hidden = entry.src.source !== "project"; // any project file, including scripts
  setFileMode(entry.kind === "image" ? "preview" : cells ? nbMode : toggle ? mdMode : "source");
}

// Show the picture or HTML page, loading it again if it was reloaded or saved since
function showFilePreview(entry) {
  const url = `${entry.viewUrl}?v=${entry.stamp}`;
  if (entry.kind === "html") {
    if ($("fileFrame").dataset.url !== url) { $("fileFrame").dataset.url = url; $("fileFrame").src = url; }
    return;
  }
  const img = $("fileImg");
  if (img.dataset.url !== url) {
    img.dataset.url = url;
    img.alt = entry.title;
    $("fileImage").classList.add("fit");
    img.onload = () => {
      if (shownFile !== entry) return;
      $("fileNote").classList.remove("error");
      $("fileNote").textContent = `${img.naturalWidth} × ${img.naturalHeight} px. ${entry.note}`;
    };
    img.onerror = () => {
      if (shownFile !== entry) return;
      $("fileNote").classList.add("error");
      $("fileNote").textContent = "This picture couldn't be shown. It may be missing, empty or damaged.";
    };
    img.src = url;
  }
}
$("fileImg").addEventListener("click", () => $("fileImage").classList.toggle("fit"));
$("fileReload").addEventListener("click", async () => {
  const entry = shownFile;
  if (!entry?.viewUrl) return;
  if (isFileDirty(entry) && !window.confirm(`${entry.title} has unsaved changes. Reload it from disk and lose them?`)) return;
  entry.stamp = Date.now();
  if (entry.kind !== "image") {
    const res = entry.src.source === "project" ? await api.readProjectFile(entry.src.path)
      : await api.readLibraryFile(entry.src.source, entry.src.parts);
    entry.content = res.ok ? res.content.replace(/\r\n/g, "\n") : null;
    entry.saved = entry.content;
    entry.sourceError = res.ok ? null : res.error;
    entry.editable = entry.src.source === "project" && res.ok;
  }
  if (shownFile === entry) showFileView(entry);
});
// Open a project file in another program. Scripts open in a text editor (VS Code or Notepad), never run.
async function openOutside(rel, name, unsaved = false) {
  const res = await api.openProjectFileOutside(rel);
  if (!res?.ok) { flashStatus(`Couldn't open ${name}: ${res?.error}`, true); return; }
  const where = res.editor ? ` in ${res.editor}` : "";
  flashStatus(unsaved ? `Opened ${name}${where}. It has unsaved changes here: save first to see them there.` : `Opened ${name}${where}.`, unsaved);
}
$("fileOutside").addEventListener("click", () => {
  const entry = shownFile;
  if (entry?.src.source === "project") openOutside(entry.src.path, entry.title, isFileDirty(entry));
});
$("binOutside").addEventListener("click", () => {
  if (shownBin) openOutside(`bin/${shownBin.name}`, `bin/${shownBin.name}`, shownBin.text !== shownBin.saved);
});
$("fileText").addEventListener("scroll", () => { $("fileGutter").scrollTop = $("fileText").scrollTop; });

const isFileDirty = (entry) => !!entry?.editable && (!!entry.cellsPending || entry.content !== entry.saved);
function updateFileState() {
  const entry = shownFile;
  if (!entry) return;
  const dirty = isFileDirty(entry);
  $("fileBadge").textContent = entry.kind === "image" ? "Picture" : !entry.editable ? "Read-only" : dirty ? "Unsaved" : "Saved";
  $("fileBadge").classList.toggle("modified", dirty);
  $("fileSave").hidden = !entry.editable;
  $("fileSave").disabled = !dirty;
  if (entry.key) findTab(entry.key)?.classList.toggle("unsaved", dirty);
}
$("fileText").addEventListener("input", () => {
  const entry = shownFile;
  if (!entry?.editable) return;
  entry.content = $("fileText").value;
  $("fileGutter").textContent = lineNumbers(entry.content);
  updateFileState();
});
// Tab indents (Shift+Tab unindents) instead of leaving the editor
$("fileText").addEventListener("keydown", (e) => {
  if (e.key !== "Tab" || !shownFile?.editable) return;
  indentWithTab(e, $("fileText"));
});
function indentWithTab(e, ta) {
  e.preventDefault();
  const { selectionStart: s, selectionEnd: end, value } = ta;
  const lineStart = value.lastIndexOf("\n", s - 1) + 1;
  if (s === end && !e.shiftKey) {
    ta.setRangeText("    ", s, end, "end");
  } else {
    const block = value.slice(lineStart, end);
    const changed = e.shiftKey ? block.replace(/^ {1,4}/gm, "") : block.replace(/^/gm, "    ");
    ta.setRangeText(changed, lineStart, end, "select");
  }
  ta.dispatchEvent(new Event("input"));
}
async function saveFile(entry = shownFile) {
  if (!entry?.editable) return false;
  flushCells(entry);
  const text = entry.eol === "\r\n" ? entry.content.replace(/\n/g, "\r\n") : entry.content;
  const res = await api.writeProjectFile(entry.src.path, text);
  if (!res?.ok) { flashStatus(`Couldn't save ${entry.title}: ${res?.error}`, true); return false; }
  entry.saved = entry.content;
  if (entry.viewUrl) entry.stamp = Date.now(); // the preview shows the saved text next time
  if (shownFile === entry) updateFileState();
  const edits = entry.title.replace(/\\/g, "/") === "nextflow.config" ? await pullConfigEdits() : [];
  flashStatus(`Saved ${entry.title}.` + (edits.length
    ? ` Updated the File block${edits.length > 1 ? "s" : ""} for ${edits.map((e) => `params.${e.name}`).join(", ")} to match.`
    : ""));
  return true;
}

// The PipeBuilder section of nextflow.config is rewritten from the File blocks on every run, so a path
// changed there by hand is copied onto its File block first (and then kept). Returns [{ blockId, name, path }].
async function pullConfigEdits() {
  if (!api?.configFileEdits || !blocks.length) return [];
  const edits = await api.configFileEdits(graphForRun()).catch(() => []);
  for (const e of edits) {
    const b = blocks.find((x) => x.id === e.blockId);
    if (b) b.props.path = e.path;
  }
  if (edits.length) { updateSelectionPanel(); draw(); }
  return edits;
}
$("fileSave").addEventListener("click", () => saveFile());

// ---------- Markdown preview ----------
// .md files open formatted (headings, tables, code, mermaid diagrams) with a contents list on the left.
// "Source" shows the plain text. The choice is remembered.
let mdMode = (() => { try { return localStorage.getItem("mdMode") || "preview"; } catch { return "preview"; } })();
// Notebooks and R Markdown remember Cells / Source separately
let nbMode = (() => { try { return localStorage.getItem("nbMode") || "preview"; } catch { return "preview"; } })();

function setFileMode(mode) {
  const preview = mode === "preview";
  const kind = shownFile?.kind;
  $("fileSource").hidden = preview;
  $("fileMd").hidden = !(preview && kind === "md");
  $("fileWeb").hidden = !(preview && kind === "html");
  $("fileImage").hidden = !(preview && (kind === "image" || kind === "svg"));
  $("fileCells").hidden = !(preview && isCellKind(kind));
  $("fileModeToggle").querySelectorAll("button").forEach((b) => b.classList.toggle("active", b.dataset.mode === mode));
  if (!shownFile) return;
  if (!preview) {
    // Edits made in the cells show up in the text
    flushCells(shownFile);
    if (shownFile.content !== null && $("fileText").value !== shownFile.content) {
      $("fileText").value = shownFile.content;
      $("fileGutter").textContent = lineNumbers(shownFile.content);
    }
    return;
  }
  if (kind === "md") { if (shownFile.rendered !== shownFile.content) renderMarkdown(shownFile); }
  else if (isCellKind(kind)) showCells(shownFile);
  else if (shownFile.viewUrl) showFilePreview(shownFile);
}

$("fileModeToggle").addEventListener("click", (e) => {
  const mode = e.target.closest("button")?.dataset.mode;
  if (!mode) return;
  if (isCellKind(shownFile?.kind)) {
    nbMode = mode;
    try { localStorage.setItem("nbMode", mode); } catch {}
  } else {
    mdMode = mode;
    try { localStorage.setItem("mdMode", mode); } catch {}
  }
  setFileMode(mode);
});

const slugify = (text) => text.toLowerCase().trim().replace(/[^\w\- ]+/g, "").replace(/\s+/g, "-");

function renderMarkdown(entry) {
  const body = $("fileMdBody");
  const toc = $("fileToc");
  entry.rendered = entry.content;
  if (!window.marked || !window.DOMPurify) {
    body.textContent = "The Markdown viewer couldn't load. Use Source to read the file.";
    toc.replaceChildren();
    return;
  }
  // Drop a leading YAML front-matter block, then let marked do GitHub-style Markdown
  const text = entry.content.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, "");
  const html = marked.parse(text, { gfm: true, breaks: false });
  body.innerHTML = DOMPurify.sanitize(html);
  fixRelativeImages(body, entry);

  // Headings get ids (for the contents list and #links); same-named headings get -1, -2…
  const used = new Map();
  const items = [];
  body.querySelectorAll("h1, h2, h3, h4, h5, h6").forEach((h) => {
    const base = slugify(h.textContent) || "section";
    const n = used.get(base) || 0;
    used.set(base, n + 1);
    h.id = n ? `${base}-${n}` : base;
    if (/^H[1-3]$/.test(h.tagName)) items.push(h);
  });
  toc.replaceChildren(...items.map((h) => {
    const a = document.createElement("a");
    a.textContent = h.textContent;
    a.href = `#${h.id}`;
    a.className = `toc-${h.tagName.toLowerCase()}`;
    return a;
  }));
  toc.hidden = items.length < 2;

  // Tables scroll sideways on their own instead of stretching the page
  body.querySelectorAll("table").forEach((t) => {
    const wrap = document.createElement("div");
    wrap.className = "md-table";
    t.replaceWith(wrap);
    wrap.appendChild(t);
  });

  // ```mermaid blocks become diagrams
  const diagrams = [...body.querySelectorAll("pre > code.language-mermaid")];
  diagrams.forEach((code) => {
    const box = document.createElement("div");
    box.className = "md-mermaid";
    box.dataset.source = code.textContent;
    box.textContent = "Drawing diagram…";
    code.parentElement.replaceWith(box);
  });
  if (diagrams.length) drawMermaid(body, entry);
  $("fileMd").scrollTop = 0;
}

// mermaid is large, so it's only loaded the first time a diagram is shown
let mermaidReady = null;
function loadMermaid() {
  mermaidReady ??= new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "vendor/mermaid.min.js";
    s.onload = () => {
      window.mermaid.initialize({ startOnLoad: false, theme: "dark", securityLevel: "strict", fontFamily: "Segoe UI, sans-serif" });
      resolve(window.mermaid);
    };
    s.onerror = () => { mermaidReady = null; reject(new Error("couldn't load vendor/mermaid.min.js")); };
    document.head.appendChild(s);
  });
  return mermaidReady;
}

let mermaidCount = 0;
async function drawMermaid(body, entry) {
  let mermaid = null, loadError = "";
  try { mermaid = await loadMermaid(); } catch (err) { loadError = err.message; }
  for (const box of body.querySelectorAll(".md-mermaid")) {
    if (shownFile !== entry) return; // the user moved to another tab
    try {
      if (!mermaid) throw new Error(loadError);
      const { svg } = await mermaid.render(`mmd${++mermaidCount}`, box.dataset.source);
      box.innerHTML = svg;
    } catch (err) {
      box.classList.add("error");
      const msg = document.createElement("div");
      msg.className = "md-mermaid-error";
      msg.textContent = `This diagram couldn't be drawn: ${String(err?.message || err).split("\n")[0]}`;
      const pre = document.createElement("pre");
      pre.textContent = box.dataset.source;
      box.replaceChildren(msg, pre);
      document.getElementById(`dmmd${mermaidCount}`)?.remove(); // mermaid leaves its error drawing behind
    }
  }
}

// Links: #headings scroll, web links open in the browser, links to other files open them in a tab
$("fileMd").addEventListener("click", (e) => {
  const a = e.target.closest("a[href]");
  if (!a) return;
  e.preventDefault();
  const href = a.getAttribute("href");
  if (href.startsWith("#")) {
    const target = $("fileMdBody").querySelector(`[id="${CSS.escape(decodeURIComponent(href.slice(1)))}"]`);
    target?.scrollIntoView({ behavior: "smooth", block: "start" });
    return;
  }
  if (/^(https?:|mailto:)/i.test(href)) { api.openExternal(href); return; }
  if (/^[a-z][\w+.-]*:/i.test(href) || !shownFile?.src) return; // other schemes are ignored
  // A relative path, from the folder of the file being shown
  const src = shownFile.src;
  const here = (src.source === "project" ? src.path : src.parts.join("/")).split("/").slice(0, -1);
  const parts = [...here];
  for (const p of decodeURIComponent(href.split("#")[0]).split(/[\\/]/)) {
    if (!p || p === ".") continue;
    if (p === "..") { if (!parts.length) return; parts.pop(); } else parts.push(p);
  }
  if (!parts.length) return;
  if (src.source === "project") openFile({ source: "project", path: parts.join("/"), name: parts[parts.length - 1] });
  else openFile({ source: src.source, parts });
});

// ---------- Notebook (.ipynb) and R Markdown (.Rmd, .qmd) cells ----------
// These open as a list of cells. Text cells show formatted: double-click one to edit it. Code cells are always
// editable, and a notebook's saved outputs are shown under them. Nothing is run here. The file's text is
// rebuilt from the cells as you type (a moment after you stop), so Source and Save always see the same thing,
// and parts of the file the cells don't touch (metadata, blank lines, chunk fences) are written back unchanged.
function isCellKind(kind) { return kind === "ipynb" || kind === "rmd"; }

const joinSource = (s) => (Array.isArray(s) ? s.join("") : String(s ?? ""));
const splitSource = (t) => (t ? t.split(/(?<=\n)/) : []); // notebooks keep each line with its \n
const stripAnsi = (t) => t.replace(/\x1b\[[0-9;?]*[A-Za-z]/g, "");

function parseCellsDoc(entry) {
  const text = entry.content;
  if (entry.kind === "ipynb") {
    // An empty file becomes an empty notebook (written out on the first edit)
    if (!text.trim()) {
      return { format: "ipynb", indent: 1, trailing: true, nb: {
        cells: [], metadata: {}, nbformat: 4, nbformat_minor: 5 } };
    }
    const nb = JSON.parse(text);
    if (!nb || typeof nb !== "object" || !Array.isArray(nb.cells)) throw new Error("this isn't a Jupyter notebook: it has no list of cells");
    if ((nb.nbformat || 0) < 4) throw new Error(`notebook format ${nb.nbformat} is too old. Open it in Jupyter and save it to update it`);
    const indent = text.match(/^\{\n([ \t]+)"/)?.[1] ?? 1; // write it back with the same indenting
    return { format: "ipynb", nb, indent, trailing: text.endsWith("\n") };
  }
  return parseRmd(text);
}
function serializeCellsDoc(doc) {
  if (doc.format === "ipynb") return JSON.stringify(doc.nb, null, doc.indent) + (doc.trailing ? "\n" : "");
  return serializeRmd(doc);
}

// R Markdown: an optional --- YAML header, then text with ```{r ...} code chunks. Every line of the file
// belongs to exactly one cell, so joining the cells gives the file back.
function parseRmd(text) {
  const trailing = text.endsWith("\n");
  const lines = (trailing ? text.slice(0, -1) : text).split("\n");
  const cells = [];
  let i = 0;
  if (lines[0] === "---") {
    const end = lines.findIndex((l, j) => j > 0 && /^(---|\.\.\.)\s*$/.test(l));
    if (end > 0) {
      cells.push({ type: "yaml", text: lines.slice(1, end).join("\n"), empty: end === 1, origEmpty: end === 1, close: lines[end] });
      i = end + 1;
    }
  }
  let buf = [];
  const flush = () => {
    if (buf.length) cells.push({ type: "text", text: buf.join("\n"), sep: !buf.join("").trim() });
    buf = [];
  };
  for (; i < lines.length; i++) {
    const m = lines[i].match(/^([ \t]*)(`{3,})\s*\{(.*)\}\s*$/);
    if (!m) { buf.push(lines[i]); continue; }
    const closeRe = new RegExp(`^${m[1]}\`{${m[2].length},}\\s*$`);
    let j = i + 1;
    while (j < lines.length && !closeRe.test(lines[j])) j++;
    if (j >= lines.length) { buf.push(lines[i]); continue; } // never closed: leave it as text
    flush();
    cells.push({ type: "chunk", header: m[3], origHeader: m[3], open: lines[i], indent: m[1], fence: m[2],
      text: lines.slice(i + 1, j).join("\n"), empty: j === i + 1, origEmpty: j === i + 1, close: lines[j] });
    i = j;
  }
  flush();
  return { format: "rmd", cells, trailing };
}
function serializeRmd(doc) {
  const out = [];
  const body = (c) => (c.empty ? [] : c.text.split("\n"));
  for (const c of doc.cells) {
    if (c.type === "yaml") out.push("---", ...body(c), c.close);
    else if (c.type === "chunk") {
      out.push(c.open !== undefined && c.header === c.origHeader ? c.open : `${c.indent}${c.fence}{${c.header}}`, ...body(c), c.close);
    } else out.push(c.text);
  }
  return out.join("\n") + (doc.trailing ? "\n" : "");
}

const cellList = (doc) => (doc.format === "ipynb" ? doc.nb.cells : doc.cells);
const cellType = (doc, c) => (doc.format === "ipynb" ? c.cell_type : c.type); // code|markdown|raw or yaml|text|chunk
const isTextCell = (doc, c) => ["markdown", "text"].includes(cellType(doc, c));
const cellText = (doc, c) => (doc.format === "ipynb" ? joinSource(c.source) : c.text);
function setCellText(doc, c, t) {
  if (doc.format === "ipynb") c.source = splitSource(t);
  // "" is either no lines or one blank line: keep what the file had
  else { c.text = t; c.empty = t === "" && (c.origEmpty ?? true); }
}
const isShownCell = (doc, c) => !(doc.format === "rmd" && c.sep);

// A new empty cell. Notebook keys are in the sorted order Jupyter writes them in.
function newCell(doc, kind) {
  if (doc.format === "ipynb") {
    const nb = doc.nb;
    const id = nb.nbformat > 4 || (nb.nbformat_minor || 0) >= 5 ? Math.random().toString(16).slice(2, 10).padEnd(8, "0") : null;
    return kind === "code"
      ? { cell_type: "code", execution_count: null, ...(id && { id }), metadata: {}, outputs: [], source: [] }
      : { cell_type: "markdown", ...(id && { id }), metadata: {}, source: [] };
  }
  const lang = doc.cells.find((c) => c.type === "chunk")?.header.match(/^\s*([\w.-]+)/)?.[1] || "r";
  return kind === "code"
    ? { type: "chunk", header: lang, indent: "", fence: "```", text: "", empty: true, close: "```" }
    : { type: "text", text: "" };
}

// Put a new cell after list index `after` (-1: at the top). R Markdown cells get blank lines around them.
function insertCell(entry, after, kind) {
  const doc = entry.doc;
  const list = cellList(doc);
  const cell = newCell(doc, kind);
  let at = after + 1;
  if (doc.format === "rmd") {
    if (at === 0 && list[0]?.type === "yaml") at = 1; // nothing goes above the header
    const blank = () => ({ type: "text", text: "", sep: true });
    const items = [cell];
    // Only add a blank line where the neighbouring text doesn't already have one
    const endsBlank = (c) => c.type === "text" && /(^|\n)[ \t]*$/.test(c.text);
    const startsBlank = (c) => c.type === "text" && /^[ \t]*(\n|$)/.test(c.text);
    if (at > 0 && !endsBlank(list[at - 1])) items.unshift(blank());
    if (at < list.length && !startsBlank(list[at])) items.push(blank());
    list.splice(at, 0, ...items);
  } else list.splice(at, 0, cell);
  cellsChanged(entry);
  renderCells(entry, list.indexOf(cell));
}

function changeCellType(entry, i, type) {
  const list = cellList(entry.doc);
  const c = list[i];
  if (c.cell_type === type) return;
  list[i] = {
    ...(type !== "code" && c.attachments && { attachments: c.attachments }),
    cell_type: type,
    ...(type === "code" && { execution_count: null }),
    ...(c.id && { id: c.id }),
    metadata: c.metadata || {},
    ...(type === "code" && { outputs: [] }),
    source: c.source,
  };
  cellsChanged(entry);
  renderCells(entry, type === "markdown" ? -1 : i);
}

function moveCell(entry, i, dir) {
  const doc = entry.doc;
  const list = cellList(doc);
  let j = i + dir;
  while (j >= 0 && j < list.length && !isShownCell(doc, list[j])) j += dir;
  if (j < 0 || j >= list.length || cellType(doc, list[j]) === "yaml") return;
  [list[i], list[j]] = [list[j], list[i]];
  cellsChanged(entry);
  renderCells(entry, j);
}

function deleteCell(entry, i) {
  const doc = entry.doc;
  const list = cellList(doc);
  if (cellText(doc, list[i]).trim() && !window.confirm("Delete this cell? This can't be undone, except by closing the file without saving.")) return;
  list.splice(i, 1);
  cellsChanged(entry);
  renderCells(entry);
}

// The file's text is rebuilt shortly after the last change, and right away before saving or showing Source
function cellsChanged(entry) {
  entry.cellsPending = true;
  clearTimeout(entry.cellsTimer);
  entry.cellsTimer = setTimeout(() => flushCells(entry), 400);
  if (shownFile === entry) updateFileState();
}
function flushCells(entry) {
  if (!entry?.cellsPending || !entry.doc) return;
  clearTimeout(entry.cellsTimer);
  entry.cellsPending = false;
  entry.content = serializeCellsDoc(entry.doc);
  entry.docText = entry.content;
  if (shownFile === entry) updateFileState();
}

function showCells(entry) {
  if (!entry.doc || entry.docText !== entry.content) {
    entry.docText = entry.content;
    try { entry.doc = parseCellsDoc(entry); entry.docError = null; }
    catch (err) { entry.doc = null; entry.docError = err.message; }
  }
  renderCells(entry, -1, true);
}

function el(tag, className, text) {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text !== undefined) e.textContent = text;
  return e;
}

function autosize(ta) {
  if (ta.hidden || !ta.isConnected) return;
  ta.style.height = "auto";
  const bar = ta.scrollWidth > ta.clientWidth ? 14 : 0; // room for a sideways scrollbar
  ta.style.height = `${ta.scrollHeight + 2 + bar}px`;
}

function renderCellMarkdown(view, text, editable) {
  view.classList.toggle("nb-empty", !text.trim());
  if (!text.trim()) { view.textContent = editable ? "Empty text cell. Double-click to write in it." : "Empty text cell."; return; }
  if (window.marked && window.DOMPurify) view.innerHTML = DOMPurify.sanitize(marked.parse(text, { gfm: true, breaks: false }));
  else view.textContent = text;
  fixRelativeImages(view, shownFile);
}

// Pictures linked with a relative path (![](plots/a.png)) load from the file's own folder
function fixRelativeImages(container, entry) {
  if (!entry?.src) return;
  const base = viewUrl(entry.src);
  container.querySelectorAll("img[src]").forEach((img) => {
    const src = img.getAttribute("src");
    if (!src || /^([a-z][\w+.-]*:|\/\/|#)/i.test(src)) return; // already a full address
    try { img.src = new URL(src, base).href; } catch {}
  });
}

function renderCells(entry, focusIndex = -1, resetScroll = false) {
  const box = $("fileCellsBody");
  const scroller = $("fileCells");
  const scroll = scroller.scrollTop;
  box.replaceChildren();
  if (!entry.doc) {
    const msg = el("div", "nb-error", `The cells couldn't be read: ${entry.docError}. Use Source to see or fix the file's text.`);
    box.appendChild(msg);
    return;
  }
  const doc = entry.doc;
  const list = cellList(doc);
  box.appendChild(cellsHeader(entry));
  if (entry.editable) box.appendChild(addBar(entry, doc.format === "rmd" && list[0]?.type === "yaml" ? 0 : -1));
  let shown = 0;
  list.forEach((c, i) => {
    if (!isShownCell(doc, c)) return;
    shown++;
    box.appendChild(cellElement(entry, c, i));
    if (entry.editable && cellType(doc, c) !== "yaml") box.appendChild(addBar(entry, i));
  });
  if (!shown) box.appendChild(el("div", "nb-none", "This file has no cells yet."));
  box.lastElementChild?.classList.add("nb-last");
  box.querySelectorAll(".nb-editor").forEach(autosize);
  scroller.scrollTop = resetScroll ? 0 : scroll;
  if (focusIndex >= 0) {
    const cell = box.querySelector(`.nb-cell[data-index="${focusIndex}"]`);
    if (cell) {
      if (cell.classList.contains("nb-textcell")) cell.querySelector(".nb-md")?.dispatchEvent(new MouseEvent("dblclick"));
      else cell.querySelector(".nb-editor")?.focus();
      cell.scrollIntoView({ block: "nearest" });
    }
  }
}

function cellsHeader(entry) {
  const doc = entry.doc;
  const head = el("div", "nb-head");
  const list = cellList(doc);
  if (doc.format === "ipynb") {
    const ks = doc.nb.metadata?.kernelspec;
    const lang = ks?.display_name || doc.nb.metadata?.language_info?.name || "Jupyter";
    const code = list.filter((c) => c.cell_type === "code");
    head.appendChild(el("span", "", `${lang} notebook · ${list.length} cell${list.length === 1 ? "" : "s"}. Cells aren't run here: outputs are the ones saved in the file.`));
    if (entry.editable && code.some((c) => c.outputs?.length)) {
      const clear = el("button", "", "Clear all outputs");
      clear.title = "Remove every cell's saved output (smaller file, cleaner git diffs)";
      clear.addEventListener("click", () => {
        code.forEach((c) => { c.outputs = []; c.execution_count = null; });
        cellsChanged(entry);
        renderCells(entry);
      });
      head.appendChild(clear);
    }
  } else {
    const chunks = list.filter((c) => c.type === "chunk").length;
    head.appendChild(el("span", "", `R Markdown · ${chunks} code chunk${chunks === 1 ? "" : "s"}. Chunks aren't run here: knit the file in R or RStudio to see results.`));
  }
  return head;
}

function addBar(entry, after) {
  const bar = el("div", "nb-add");
  const code = el("button", "", entry.doc.format === "ipynb" ? "+ Code" : "+ Chunk");
  const text = el("button", "", "+ Text");
  code.addEventListener("click", () => insertCell(entry, after, "code"));
  text.addEventListener("click", () => insertCell(entry, after, "text"));
  bar.append(code, text);
  return bar;
}

function cellElement(entry, c, i) {
  const doc = entry.doc;
  const type = cellType(doc, c);
  const textCell = isTextCell(doc, c);
  const editable = entry.editable;
  const cell = el("div", `nb-cell nb-${type}${textCell ? " nb-textcell" : ""}`);
  cell.dataset.index = i;

  const gutter = el("div", "nb-gutter");
  if (type === "code") gutter.textContent = `[${c.execution_count ?? " "}]`;
  else if (type === "raw") gutter.textContent = "raw";
  else if (type === "yaml") gutter.textContent = "YAML";
  else if (type === "chunk") gutter.textContent = c.header.match(/^\s*([\w.-]+)/)?.[1] || "";
  const main = el("div", "nb-main");
  cell.append(gutter, main);

  if (type === "chunk") {
    const row = el("label", "nb-chunk-row");
    row.append(el("span", "nb-fence", "```{"));
    const header = el("input", "nb-chunk-header");
    header.value = c.header;
    header.spellcheck = false;
    header.readOnly = !editable;
    header.placeholder = "r name, echo=FALSE";
    header.title = "The chunk's language, name and options";
    header.addEventListener("input", () => {
      c.header = header.value;
      gutter.textContent = c.header.match(/^\s*([\w.-]+)/)?.[1] || "";
      cellsChanged(entry);
    });
    row.append(header, el("span", "nb-fence", "}"));
    main.appendChild(row);
  }

  const ta = el("textarea", "nb-editor");
  ta.value = cellText(doc, c);
  ta.readOnly = !editable;
  ta.spellcheck = textCell;
  if (!textCell) ta.wrap = "off";
  main.appendChild(ta);

  let view = null;
  if (textCell) {
    view = el("div", "nb-md md-body");
    renderCellMarkdown(view, ta.value, editable);
    ta.hidden = true;
    main.insertBefore(view, ta);
    view.addEventListener("dblclick", () => {
      if (!editable) return;
      view.hidden = true;
      ta.hidden = false;
      autosize(ta);
      ta.focus();
    });
  }
  const finishText = () => {
    if (!view || ta.hidden) return;
    renderCellMarkdown(view, ta.value, editable);
    ta.hidden = true;
    view.hidden = false;
  };

  ta.addEventListener("input", () => {
    setCellText(doc, c, ta.value);
    autosize(ta);
    cellsChanged(entry);
  });
  ta.addEventListener("blur", finishText);
  ta.addEventListener("keydown", (e) => {
    if (e.key === "Tab" && editable) { indentWithTab(e, ta); return; }
    if (e.key === "Escape" && view) { e.preventDefault(); finishText(); return; }
    if (e.key === "Enter" && (e.shiftKey || e.ctrlKey)) {
      // Shift+Enter: done with this cell, go to the next one (a new code cell at the end)
      e.preventDefault();
      finishText();
      let next = cell.nextElementSibling;
      while (next && !next.classList.contains("nb-cell")) next = next.nextElementSibling;
      if (next) {
        if (next.classList.contains("nb-textcell")) next.scrollIntoView({ block: "nearest" });
        else next.querySelector(".nb-editor")?.focus();
      } else if (editable && e.shiftKey) insertCell(entry, i, "code");
    }
  });

  if (type === "code" && c.outputs?.length) main.appendChild(outputsElement(c.outputs));

  if (editable && type !== "yaml") {
    const tools = el("div", "nb-tools");
    if (doc.format === "ipynb") {
      const sel = el("select");
      sel.title = "Cell type";
      for (const [v, label] of [["code", "Code"], ["markdown", "Text"], ["raw", "Raw"]]) {
        const o = el("option", "", label);
        o.value = v;
        sel.appendChild(o);
      }
      sel.value = type;
      sel.addEventListener("change", () => changeCellType(entry, i, sel.value));
      tools.appendChild(sel);
    }
    const btn = (label, title, fn) => {
      const b = el("button", "", label);
      b.title = title;
      b.addEventListener("mousedown", (e) => e.preventDefault()); // keep the editor's focus and caret
      b.addEventListener("click", fn);
      tools.appendChild(b);
    };
    if (textCell) btn("✎", "Edit this text (or double-click it)", () => view.dispatchEvent(new MouseEvent("dblclick")));
    btn("↑", "Move up", () => moveCell(entry, i, -1));
    btn("↓", "Move down", () => moveCell(entry, i, 1));
    if (type === "code" && c.outputs?.length) {
      btn("⌫", "Clear this cell's output", () => { c.outputs = []; c.execution_count = null; cellsChanged(entry); renderCells(entry); });
    }
    btn("✕", "Delete cell", () => deleteCell(entry, i));
    cell.appendChild(tools);
  }
  return cell;
}

// A notebook cell's saved outputs: text, errors, pictures, HTML tables
function outputsElement(outputs) {
  const box = el("div", "nb-outputs");
  for (const o of outputs) {
    const out = el("div", "nb-output");
    if (o.output_type === "stream") {
      out.appendChild(el("pre", o.name === "stderr" ? "stderr" : "", stripAnsi(joinSource(o.text))));
    } else if (o.output_type === "error") {
      out.appendChild(el("pre", "error", stripAnsi((o.traceback || []).join("\n")) || `${o.ename}: ${o.evalue}`));
    } else {
      const d = o.data || {};
      const pic = ["image/png", "image/jpeg", "image/gif"].find((t) => d[t]);
      if (pic) {
        const img = el("img");
        img.src = `data:${pic};base64,${joinSource(d[pic]).replace(/\s+/g, "")}`;
        img.alt = "Output picture";
        out.appendChild(img);
      } else if (d["image/svg+xml"]) {
        const img = el("img");
        img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(joinSource(d["image/svg+xml"]))}`;
        img.alt = "Output picture";
        out.appendChild(img);
      } else if (d["text/html"] && window.DOMPurify) {
        const html = el("div", "nb-html");
        html.innerHTML = DOMPurify.sanitize(joinSource(d["text/html"]));
        out.appendChild(html);
      } else if (d["text/markdown"]) {
        const md = el("div", "md-body");
        renderCellMarkdown(md, joinSource(d["text/markdown"]), false);
        out.appendChild(md);
      } else if (d["text/plain"] || d["text/latex"]) {
        out.appendChild(el("pre", "", stripAnsi(joinSource(d["text/plain"] || d["text/latex"]))));
      } else {
        const kinds = Object.keys(d).join(", ") || o.output_type;
        out.appendChild(el("pre", "dim", `(output of type ${kinds} can't be shown here)`));
      }
    }
    box.appendChild(out);
  }
  return box;
}

// Links in text cells and outputs: web links go to the browser, nothing else navigates
$("fileCells").addEventListener("click", (e) => {
  const a = e.target.closest("a[href]");
  if (!a) return;
  e.preventDefault();
  const href = a.getAttribute("href");
  if (/^(https?:|mailto:)/i.test(href)) api.openExternal(href);
});

// ---------- Resizable panels ----------
document.querySelectorAll(".splitter").forEach((splitter) => {
  const target = $(splitter.dataset.target);
  const side = splitter.dataset.side;
  splitter.addEventListener("pointerdown", (e) => {
    splitter.setPointerCapture(e.pointerId);
    splitter.classList.add("dragging");
    const startX = e.clientX;
    const startW = target.offsetWidth;
    const move = (ev) => {
      const dx = ev.clientX - startX;
      target.style.width = `${startW + (side === "left" ? dx : -dx)}px`;
      resizeCanvas();
    };
    const up = () => {
      splitter.classList.remove("dragging");
      splitter.removeEventListener("pointermove", move);
      splitter.removeEventListener("pointerup", up);
    };
    splitter.addEventListener("pointermove", move);
    splitter.addEventListener("pointerup", up);
  });
});

// ---------- Channel modules (block types) ----------
// Loaded at startup from channels/<category>/<module>/. Blocks are coloured by category.
let BLOCK_TYPES = []; // { id, category, label, color, files, script, inputs, outputs, parameters, errors }
let CATEGORIES = [];  // [{ category, modules }]
let TYPE_INDEX = new Map(); // id -> block type
const CATEGORY_COLORS = {
  read_processing: "#2e9e5b",
  quality_control: "#3a7bd5",
  assembly: "#9b5de5",
  alignment: "#d9822b",
  polishing: "#16a6a0",
  quantification: "#e06c5a",
  peak_calling: "#b07cd8",
  coverage: "#3fb5c9",
  intervals: "#a3be5c",
  annotation: "#d6457a",
  reference: "#c9a227",
  variant_calling: "#7f8fa6",
};
const FALLBACK_COLORS = ["#5b6bd6", "#b85c38", "#4f9d69", "#a05bd6", "#c75b7a"];
const prettyCategory = (c) => c.replace(/^\d+[_-]/, "").replace(/[_-]+/g, " ").replace(/\b\w/g, (m) => m.toUpperCase());

const GRID = 25;
const PORT_R = 10;      // radius of input cutouts and output circles
const PORT_GAP = 74;    // minimum horizontal space per port
const BLOCK_H = 64;
const CORNER = 6;

// Size, port positions and outline for a block (or a block type), cached per type and input count.
// Connectors are triangles: each output is a triangle pointing out of the block, each input a
// V-shaped notch the incoming triangle sits in. Most blocks are rectangles (inputs along the top,
// outputs along the bottom); channel operators (.map, .filter, ...) are circles with their
// ports around the edge. Blocks with a growing number of inputs (Publish) get wider as inputs are added.
// ins / outs: [{ x, y, a }] where a is the direction (radians) the connector triangle points.
// Notch size as a fraction of PORT_R. Connector triangles are exactly this size, so they sit flush:
// an output triangle's flat base lies on the block edge, and a connected one fills the input notch.
const NOTCH_HALF = 0.85, NOTCH_DEPTH = 1.0;
const CIRCLE_R = 46;
const CIRCLE_OPS = new Set(["map", "filter", "collect", "flatten", "groupTuple", "join", "combine", "mix", "view", "splitCsv", "flatMap"]);
const isCircleType = (type) => !!type.custom && CIRCLE_OPS.has(type.op);

const geomCache = new Map();
function geom(x) {
  const block = x.kind === "block" ? x : null;
  const type = block ? blockType(block) : x;
  const inputs = block ? ins(block) : type.inputs;
  const key = `${type.id}:${inputs.length}`;
  if (geomCache.has(key)) return geomCache.get(key);
  const g = isCircleType(type) ? circleGeom(inputs.length, type.outputs.length) : rectGeom(type, inputs.length);
  geomCache.set(key, g);
  return g;
}

function rectGeom(type, nIn) {
  const nOut = type.outputs.length;
  const gap = type.op === "publish" ? 112 : PORT_GAP; // Publish names are long (busco_results)
  const w = Math.max(170, Math.max(nIn, nOut) * gap + 16);
  const h = BLOCK_H;
  const inX = Array.from({ length: nIn }, (_, i) => (w * (i + 1)) / (nIn + 1));
  const outX = Array.from({ length: nOut }, (_, i) => (w * (i + 1)) / (nOut + 1));
  const r = PORT_R, c = CORNER, hw = NOTCH_HALF * r, dp = NOTCH_DEPTH * r;
  let d = `M${c},0 `;
  for (const ix of inX) d += `L${ix - hw},0 L${ix},${dp} L${ix + hw},0 `;
  d += `L${w - c},0 Q${w},0 ${w},${c} L${w},${h - c} Q${w},${h} ${w - c},${h} L${c},${h} Q0,${h} 0,${h - c} L0,${c} Q0,0 ${c},0 Z`;
  return {
    shape: "rect", w, h, gap, inX, outX, path: new Path2D(d),
    ins: inX.map((ix) => ({ x: ix, y: 0, a: Math.PI / 2 })),    // triangle points down into the notch
    outs: outX.map((ox) => ({ x: ox, y: h, a: Math.PI / 2 })),  // triangle points down out of the block
  };
}

// Ports spread around the top (inputs) and bottom (outputs) of a circle.
function circleGeom(nIn, nOut) {
  const R = CIRCLE_R, cx = R, cy = R;
  // Inputs spread over at most ~250 degrees of the top, so a .mix with many inputs keeps its output clear
  const stepFor = (n) => (n > 1 ? Math.min(0.75, 4.4 / (n - 1)) : 0.75);
  const angles = (n, centre) => Array.from({ length: n }, (_, i) => centre + (i - (n - 1) / 2) * stepFor(n));
  const inA = angles(nIn, -Math.PI / 2), outA = angles(nOut, Math.PI / 2);
  const at = (a, rad = R) => ({ x: cx + rad * Math.cos(a), y: cy + rad * Math.sin(a) });
  const path = new Path2D();
  if (!inA.length) {
    path.arc(cx, cy, R, 0, Math.PI * 2);
  } else {
    // Arc between notches; each notch is a V pointing at the centre
    const delta = (NOTCH_HALF * PORT_R) / R;
    const start = at(inA[0] + delta);
    path.moveTo(start.x, start.y);
    inA.forEach((a, i) => {
      const next = i + 1 < inA.length ? inA[i + 1] : inA[0] + Math.PI * 2;
      path.arc(cx, cy, R, a + delta, next - delta);
      const apex = at(next, R - NOTCH_DEPTH * PORT_R), after = at(next + delta);
      path.lineTo(apex.x, apex.y);
      path.lineTo(after.x, after.y);
    });
    path.closePath();
  }
  return {
    shape: "circle", w: R * 2, h: R * 2, gap: PORT_GAP, R, cx, cy, path,
    inX: inA.map((a) => at(a).x), outX: outA.map((a) => at(a).x),
    ins: inA.map((a) => ({ ...at(a), a: a + Math.PI })),        // triangle points in, toward the centre
    outs: outA.map((a) => ({ ...at(a), a })),                   // triangle points out
  };
}

// A block's input ports. Publish has one input per published channel plus one free input ("+").
// .mix has one input per connected channel plus one free input (at least two inputs).
const mixCount = (b) => connections.filter((c) => c.to === b).length;
const mixPortName = (i) => `in${i + 1}`;
function ins(b) {
  const t = blockType(b);
  if (t.op === "mix") {
    const n = Math.max(2, mixCount(b) + 1);
    return Array.from({ length: n }, (_, i) =>
      port(mixPortName(i), i < mixCount(b) ? `Channel ${i + 1}` : "Connect another channel here to mix it in"));
  }
  if (t.op !== "publish") return t.inputs;
  return [
    ...b.props.slots.map((s) => port(s.name, `Published as "${s.name}" in results/${s.path}`)),
    port("+", "Connect a channel here to publish it"),
  ];
}

// "fastq | fastq_long" -> ["fastq", "fastq_long"]
const typesOf = (port) => port.types || [port.type];
const portsMatch = (outPort, inPort) => typesOf(outPort).some((t) => typesOf(inPort).includes(t));
const typeList = (items) => [...new Set(items.flatMap(typesOf))].join(", ");

function moduleTooltip(type) {
  if (type.errors.length) return `${type.label} can't be used until description.md is fixed:\n• ${type.errors.join("\n• ")}`;
  const ports = (items) => items.length ? items.map((p) => `  ${p.name} (${p.type})`).join("\n") : "  none";
  return `${type.label}\n\nInputs:\n${ports(type.inputs)}\nOutputs:\n${ports(type.outputs)}\n\nDrag onto the grid to add this block.`;
}

// Channels tab: category folders -> module folders (draggable) -> description.md / main.nf
// Search: every word must appear in the module's name, label, category, summary, or port names/types.
// The text is built once per module.
function withSearchText(type) {
  type.searchText = [type.id, type.package || "", type.label, prettyCategory(type.category), type.summary,
    ...[...type.inputs, ...type.outputs].flatMap((p) => [p.name, ...typesOf(p)])].join(" ").toLowerCase();
  return type;
}
function moduleMatches(type, query) {
  if (!query) return true;
  return query.toLowerCase().split(/\s+/).filter(Boolean).every((word) => type.searchText.includes(word));
}

// A folder row whose contents are only built the first time it's opened.
function lazyFolder(depth, rowOpts, fill, { open = false, onToggle } = {}) {
  const li = document.createElement("li");
  const row = treeRow(depth, { chevron: "▸", ...rowOpts });
  li.appendChild(row);
  makeFolder(li, row, open);
  const ul = document.createElement("ul");
  li.appendChild(ul);
  let filled = false;
  const ensure = () => { if (!filled) { filled = true; fill(ul); } };
  if (open) ensure();
  row.addEventListener("click", () => {
    const isOpen = !li.classList.contains("collapsed");
    if (isOpen) ensure();
    onToggle?.(isOpen);
  });
  return { li, row, ul };
}

// One draggable channel row (module folder); its files are listed when it's opened.
// Project blocks (made with New block…) also get an "Edit block…" row.
function channelItem(type, depth) {
  const valid = type.errors.length === 0;
  const open = type.project
    ? (file) => openFile({ source: "project", path: `${type.dir}/${file}`, name: file })
    : (file) => openFile({ source: "channels", parts: [...type.path, file] });
  const { li, row } = lazyFolder(depth, { icon: !valid ? "⚠" : type.project ? "✎" : "📁", name: type.name }, (ul) => {
    const files = fileList(type.files.filter((f) => f !== "block.json"), depth + 1, open);
    if (type.project) {
      const editLi = document.createElement("li");
      const editRow = treeRow(depth + 1, { icon: "✎", name: "Edit block…" });
      editRow.classList.add("edit-row");
      editRow.addEventListener("click", () => openBlockDialog(type));
      editLi.appendChild(editRow);
      files.prepend(editLi);
    }
    ul.replaceWith(files);
  });
  row.classList.add("module-row");
  row.classList.toggle("project-block", !!type.project);
  row.classList.toggle("invalid", !valid);
  row.draggable = valid;
  row.title = moduleTooltip(type);
  row.addEventListener("dragstart", (e) => {
    e.dataTransfer.setData("application/x-pipebuilder-block", type.id);
    e.dataTransfer.effectAllowed = "copy";
  });
  return li;
}

// Channel rows under a folder, grouping tools with several channels (e.g. deeptools) into package folders.
// all: every module of this group, for the package counts.
function appendModules(ul, types, depth, openPackages, all = types) {
  const packages = new Map(); // package name -> its <ul>
  for (const type of types) {
    if (!type.package) { ul.appendChild(channelItem(type, depth)); continue; }
    if (!packages.has(type.package)) {
      const pkgLi = document.createElement("li");
      const pkgRow = treeRow(depth, { chevron: "▸", icon: "📦", name: type.package });
      pkgRow.classList.add("package-row");
      pkgRow.title = `${type.package}: ${all.filter((m) => m.package === type.package).length} channels`;
      makeFolder(pkgLi, pkgRow, openPackages);
      pkgLi.appendChild(pkgRow);
      const pkgUl = document.createElement("ul");
      pkgLi.appendChild(pkgUl);
      ul.appendChild(pkgLi);
      packages.set(type.package, pkgUl);
    }
    packages.get(type.package).appendChild(channelItem(type, depth + 1));
  }
}

// Channels tab: category folders -> package folders -> channels -> files
function renderChannels() {
  const list = $("channelTree");
  list.replaceChildren();
  const query = $("channelSearch").value.trim();
  let shown = 0;
  // Project blocks sit in the same folders as the built-in channels (a folder of their own if new)
  const names = [...new Set([...CATEGORIES.map((c) => c.category), ...PROJECT_TYPES.map((t) => t.category)])].sort((a, b) => a.localeCompare(b));
  for (const category of names) {
    const modules = CATEGORIES.find((c) => c.category === category)?.modules || [];
    const types = [...modules.map((m) => TYPE_INDEX.get(m.id)), ...PROJECT_TYPES.filter((t) => t.category === category)];
    const matching = types.filter((t) => moduleMatches(t, query));
    if (!matching.length) continue;
    shown += matching.length;
    const catLi = document.createElement("li");
    const catRow = treeRow(0, { chevron: "▾", icon: "📂", name: prettyCategory(category), swatch: categoryColor(category) });
    catRow.classList.add("category-row");
    makeFolder(catLi, catRow, true);
    catLi.appendChild(catRow);
    const ul = document.createElement("ul");
    appendModules(ul, matching, 1, !!query, types); // packages open while searching
    catLi.appendChild(ul);
    list.appendChild(catLi);
  }
  if (!shown) {
    const p = document.createElement("p");
    p.className = "hint";
    p.textContent = query ? `No channels match "${query}".` : "No channels found in the channels/ folder.";
    list.appendChild(p);
  }
}

$("channelSearch").addEventListener("input", () => renderChannels());
$("channelSearch").addEventListener("keydown", (e) => { if (e.key === "Escape") { e.target.value = ""; renderChannels(); } });

// Folder names may start with a number to set their order ("01_inputs"); colours use the plain name.
const categoryColor = (category) =>
  CATEGORY_COLORS[category.replace(/^\d+[_-]/, "")] ||
  FALLBACK_COLORS[Math.max(0, CATEGORIES.findIndex((c) => c.category === category)) % FALLBACK_COLORS.length];

let LOCAL_TYPES = [];   // the hand-written channels
let PROJECT_TYPES = []; // blocks made with New block…, from <project>/blocks/
function rebuildTypes() {
  BLOCK_TYPES = [...LOCAL_TYPES, ...PROJECT_TYPES, ...CUSTOM_BLOCKS];
  TYPE_INDEX = new Map(BLOCK_TYPES.map((t) => [t.id, t]));
  geomCache.clear();
}

async function loadChannels() {
  CATEGORIES = (await api?.listChannels()) || [];
  LOCAL_TYPES = CATEGORIES.flatMap(({ category, modules }) => modules.map((m) => withSearchText({ ...m, color: categoryColor(category) })));
  rebuildTypes();
  renderChannels();
}

// ---------- Custom blocks: File, Value and Nextflow channel operators ----------
// These aren't files. Each one becomes a line of Nextflow in the generated main.nf, using the block's
// output name as the channel's variable name. Their settings and docs are shown in the inspector.
const port = (name, text) => ({ name, text, types: ["any"], type: "any", meta: "any" });
const OP_COLOR = "#c586c0", SOURCE_COLOR = "#4ec9b0";
const CUSTOM_BLOCKS = [
  {
    op: "file", label: "File", color: SOURCE_COLOR, inputs: [], outputs: [port("out", "Each matching file as tuple(name, file)")],
    defaults: { outName: "input_file", path: "data/input.fasta", type: "any" },
    summary: "A file (or glob of files) from disk.",
    doc: "Turns a path into a channel with channel.fromPath(). Each file is emitted as tuple(file.simpleName, file), the same shape the channel modules use, so it can feed them directly. Use a path relative to the project folder (e.g. data/genome.fasta) so it also works in Docker stub runs. Globs like data/*.fasta give one item per file. Set Type to what the file is (fasta, fastq, ...) so it connects to the right inputs. The path is written as params.<output name> at the top of main.nf, so it can be changed there or with --<output name> on the command line. If the file isn't in the project yet, stub runs use a placeholder.",
    example: "params.input_file = 'data/genome.fasta'\n...\ninput_file = channel.fromPath(params.input_file, checkIfExists: true)\n    .map { f -> tuple(f.simpleName, f) }",
  },
  {
    op: "value", label: "Value", color: SOURCE_COLOR, inputs: [], outputs: [port("out", "The value, as a value channel")],
    defaults: { outName: "value", value: "GCF_000172635.2", type: "accession" },
    summary: "A fixed value, e.g. an accession or setting.",
    doc: "channel.value() holds a single value that can be read any number of times, so every task gets it. Use it for settings and identifiers such as an NCBI accession.",
    example: "value = channel.value('GCF_000172635.2')",
  },
  {
    op: "map", label: ".map", color: OP_COLOR, inputs: [port("in", "Channel to transform")], outputs: [port("out", "Transformed items")],
    defaults: { outName: "mapped", closure: "{ id, file -> tuple(id, file) }", type: "auto" },
    summary: "Transform every item with a closure.",
    doc: "Runs the closure on each item and emits whatever it returns. Use it to reshape tuples, rename samples or pull out one field. A tuple item can be unpacked into named arguments: { id, file -> ... }. Output type: choose what the result is, or leave it as auto (connects to anything).",
    example: "mapped = reads.map { id, files -> tuple(id.toUpperCase(), files) }",
  },
  {
    op: "splitCsv", label: ".splitCsv", color: OP_COLOR, inputs: [port("in", "CSV file(s), e.g. from a File block")], outputs: [port("out", "One item per row")],
    defaults: { outName: "rows", options: "header: true", type: "auto" },
    summary: "Read a CSV file into one item per row.",
    doc: "Parses each CSV file and emits every row as its own item. With header: true, each row is a map keyed by column name (row.sample, row.fastq_1). When the input is tuple(name, file) from a File block, each row comes out as tuple(name, row). Other options: sep: '\\t' for tab-separated files, skip: 1 to skip lines.",
    example: "rows = samplesheet.splitCsv(header: true)\n// then: rows.map { name, row -> tuple(row.sample, file(row.fastq_1)) }",
  },
  {
    op: "flatMap", label: ".flatMap", color: OP_COLOR, inputs: [port("in", "Channel to expand")], outputs: [port("out", "Every item the closure returned")],
    defaults: { outName: "expanded", closure: "{ id, files -> files.collect { f -> tuple(id, f) } }", type: "auto" },
    summary: "Turn each item into several items.",
    doc: "Like .map, but the closure returns a list and every element of that list is emitted as its own item. Use it to split a pair of read files into two separate items, for example to run FastQC once per file.",
    example: "per_file = pairs.flatMap { id, r1, r2 -> [tuple(id, r1), tuple(id, r2)] }",
  },
  {
    op: "filter", label: ".filter", color: OP_COLOR, inputs: [port("in", "Channel to filter")], outputs: [port("out", "Items that passed")],
    defaults: { outName: "filtered", closure: "{ id, file -> file.size() > 0 }", type: "auto" },
    summary: "Keep only items where the closure is true.",
    doc: "Emits only the items for which the closure returns true. The items themselves are unchanged, so the output type is the same as the input.",
    example: "filtered = reads.filter { id, file -> id.startsWith('sample') }",
  },
  {
    op: "collect", label: ".collect", color: OP_COLOR, inputs: [port("in", "Channel to gather")], outputs: [port("out", "One list of every item")],
    defaults: { outName: "collected", type: "auto" },
    summary: "Gather every item into one list.",
    doc: "Waits for the channel to finish, then emits a single list holding every item, as a value channel. Use it before a step that needs all samples at once, such as a summary report. Note that it nests tuples: [[id, file], [id, file], ...].",
    example: "collected = reports.collect()",
  },
  {
    op: "flatten", label: ".flatten", color: OP_COLOR, inputs: [port("in", "Channel of lists or tuples")], outputs: [port("out", "One item per element")],
    defaults: { outName: "flattened", type: "auto" },
    summary: "Split lists and tuples into single items.",
    doc: "Emits every element of each list or tuple as its own item, recursively. Handy after .collect(), or to turn tuple(id, [r1, r2]) into separate files.",
    example: "flattened = files.flatten()",
  },
  {
    op: "groupTuple", label: ".groupTuple", color: OP_COLOR, inputs: [port("in", "Channel of tuples")], outputs: [port("out", "One tuple per key")],
    defaults: { outName: "grouped", type: "auto" },
    summary: "Group tuples that share their first element.",
    doc: "Collects tuples with the same key (the first element) into one tuple: (id, a), (id, b) becomes (id, [a, b]). Use it to bring per-file results back together per sample.",
    example: "grouped = per_file.groupTuple()",
  },
  {
    op: "join", label: ".join", color: OP_COLOR, inputs: [port("left", "Tuples keyed by sample"), port("right", "Tuples keyed by sample")], outputs: [port("out", "Matched tuples")],
    defaults: { outName: "joined", type: "auto" },
    summary: "Match two channels by key (e.g. sample ID).",
    doc: "Pairs items from two channels whose first element matches: (id, a) and (id, b) become (id, a, b). Items without a match are dropped. Use it to keep each sample's reads with that sample's own assembly when there are several samples.",
    example: "joined = reads.join(assemblies)",
  },
  {
    op: "combine", label: ".combine", color: OP_COLOR, inputs: [port("left", "First channel"), port("right", "Second channel")], outputs: [port("out", "Every pairing")],
    defaults: { outName: "combined", type: "auto" },
    summary: "Pair every item with every item of another channel.",
    doc: "Emits every combination of items from the two channels (a cross product). Use it to run every sample against every reference or parameter set.",
    example: "combined = samples.combine(references)",
  },
  {
    op: "mix", label: ".mix", color: OP_COLOR, inputs: [port("in1", "First channel"), port("in2", "Second channel")], outputs: [port("out", "Items from every input")],
    defaults: { outName: "mixed", type: "auto" },
    summary: "Merge two or more channels into one.",
    doc: "Emits the items of all the connected channels in one channel, in whatever order they arrive. Connect any number of channels: the block grows a new input each time, and disconnecting one removes its input. Use it to send results from different steps to the same next step, e.g. every QC report into MultiQC.",
    example: "mixed = fastqc_zips.mix(star_logs, verse_summaries)",
  },
  {
    op: "publish", label: "Publish", color: "#e8a33d", inputs: [port("+", "Connect a channel to publish it")], outputs: [],
    defaults: { outName: "publish", slots: [] },
    summary: "Save channels as pipeline outputs (results/).",
    doc: "Adds the connected channels to the workflow's publish: section and the output {} block, so Nextflow copies their files out of work/ into the output folder (results/ by default), one folder per output. Connect any number of channels: the block grows a new input each time. Each output's name and folder can be changed below. Disconnecting a channel removes its output.",
    example: "workflow {\n    main:\n    ...\n    publish:\n    fastqc_html = FASTQC.out.html\n}\n\noutput {\n    fastqc_html {\n        path 'fastqc_html'\n    }\n}",
  },
  {
    op: "view", label: ".view", color: OP_COLOR, inputs: [port("in", "Channel to print")], outputs: [port("out", "The same items, unchanged")],
    defaults: { outName: "viewed", type: "auto" },
    summary: "Print each item to the run output.",
    doc: "Prints every item to the console (the Output panel during a run) and passes it on unchanged. Use it to check what a channel contains.",
    example: "viewed = reads.view()",
  },
].map((b) => ({ ...b, id: `custom:${b.op}`, custom: true, category: "custom", files: [], script: "", parameters: [], errors: [] }))
  .filter((b) => !DEMO || DEMO_ALLOWED.has(b.id));

const isCustom = (b) => !!blockType(b).custom;

// Data types the block's ports carry. Custom blocks work out their output type: a fixed choice, or
// "auto", which follows the input for operators that don't change items (filter, mix, view) and
// otherwise matches anything.
function outTypes(b, j, seen = new Set()) {
  const t = blockType(b);
  if (!t.custom) return typesOf(t.outputs[j]);
  if (b.props.type && b.props.type !== "auto") return [b.props.type];
  if (["filter", "mix", "view"].includes(t.op) && !seen.has(b)) {
    seen.add(b);
    const c = incoming(b, 0);
    if (c) return outTypes(c.from, c.out, seen);
  }
  return ["any"];
}
const inTypes = (b, i) => typesOf(ins(b)[i]);
const typesFit = (outs, ins) => outs.includes("any") || ins.includes("any") || outs.some((t) => ins.includes(t));
// Label under an output circle: custom blocks show their output (channel) name
const outLabel = (b, j) => (isCustom(b) ? b.props.outName : blockType(b).outputs[j].name);

// Every data type used by the channel modules, for the Type menus
let knownTypesCache = null;
function knownTypes() {
  if (knownTypesCache?.src === BLOCK_TYPES) return knownTypesCache.list;
  const list = [...new Set([...LOCAL_TYPES, ...PROJECT_TYPES].flatMap((t) => [...t.inputs, ...t.outputs].flatMap(typesOf)))].filter((t) => t !== "any").sort();
  knownTypesCache = { src: BLOCK_TYPES, list };
  return list;
}

// Right-hand panel list
function renderCustomBlocks() {
  const list = $("customBlockList");
  list.replaceChildren();
  for (const t of CUSTOM_BLOCKS) {
    const row = document.createElement("div");
    row.className = "custom-block";
    row.draggable = true;
    row.style.borderLeftColor = t.color;
    row.title = `${t.label}: ${t.doc}\n\n${t.example}\n\nDrag onto the grid.`;
    const name = document.createElement("span");
    name.className = "cb-name";
    name.textContent = t.label;
    const desc = document.createElement("span");
    desc.className = "cb-desc";
    desc.textContent = t.summary;
    row.append(name, desc);
    row.addEventListener("dragstart", (e) => {
      e.dataTransfer.setData("application/x-pipebuilder-block", t.id);
      e.dataTransfer.effectAllowed = "copy";
    });
    list.appendChild(row);
  }
}
renderCustomBlocks();

// ---------- Pre-made pipelines ----------
let PIPELINES = []; // { id, title, summary, files, graph, errors }

function renderPipelines() {
  const list = $("pipelineTree");
  list.replaceChildren();
  if (!PIPELINES.length) {
    const p = document.createElement("p");
    p.className = "hint";
    p.textContent = "No pipelines found in the pipelines/ folder.";
    list.appendChild(p);
  }
  for (const pl of PIPELINES) {
    const li = document.createElement("li");
    const valid = pl.errors.length === 0;
    const row = treeRow(0, { chevron: "▸", icon: valid ? "⛓" : "⚠", name: pl.id });
    row.classList.add("module-row");
    row.classList.toggle("invalid", !valid);
    row.draggable = valid;
    const nBlocks = pl.graph?.blocks.length ?? 0, nConn = pl.graph?.connections.length ?? 0;
    row.title = valid
      ? `${pl.title}\n${pl.summary}\n\n${nBlocks} blocks · ${nConn} connections\nDrag onto the grid to add the whole pipeline.`
      : `${pl.title} can't be used:\n• ${pl.errors.join("\n• ")}`;
    row.addEventListener("dragstart", (e) => {
      e.dataTransfer.setData("application/x-pipebuilder-pipeline", pl.id);
      e.dataTransfer.effectAllowed = "copy";
    });
    makeFolder(li, row);
    if (pl.saved) {
      row.classList.add("saved-pipeline");
      row.title += "\n\nSaved with Save to pre-made pipelines.";
      const del = document.createElement("button");
      del.className = "pl-delete";
      del.textContent = "🗑";
      del.title = `Delete ${pl.title} (moves it to the Recycle Bin)`;
      del.addEventListener("click", async (e) => {
        e.stopPropagation();
        if (!confirm(`Delete the saved pipeline "${pl.title}"?\n\nIts folder is moved to the Recycle Bin.`)) return;
        const res = await api.deletePremade(pl.id);
        if (!res?.ok) { flashStatus(`Couldn't delete ${pl.title}: ${res?.error}`, true); return; }
        await loadPipelines();
        flashStatus(`Deleted ${pl.title}.`);
      });
      row.appendChild(del);
    }
    li.appendChild(row);
    li.appendChild(fileList(pl.files, 1, (file) => openFile({ source: "pipelines", parts: [pl.id, file] })));
    list.appendChild(li);
  }
}

async function loadPipelines() {
  PIPELINES = (await api?.listPipelines()) || [];
  renderPipelines();
}

// ---------- Workspace state ----------
const canvas = $("grid");
const ctx = canvas.getContext("2d");
const view = { x: 0, y: 0, scale: 1 }; // screen = world * scale + (x, y)

const blocks = [];      // { kind: "block", id, n, type, name?, x, y, script }  (x, y = top-left)
const connections = []; // { kind: "connection", from: block, out: index, to: block, in: index }
let selected = null;
let linkDraft = null;   // { from, out, x, y, target: { block, in } | null, ok, reason }
let nextBlockId = 0;
const blockCounters = {}; // per module, for names like "QUAST #2"

const snapOn = () => $("snap").checked;

// Short message in the status bar (red when it's an error).
let statusTimer = null;
function flashStatus(text, isError = false) {
  const el = $("statusMsg");
  el.textContent = text;
  el.classList.toggle("error", isError);
  clearTimeout(statusTimer);
  statusTimer = setTimeout(() => { el.textContent = ""; }, 6000);
}

function resizeCanvas() {
  const r = canvas.parentElement.getBoundingClientRect();
  if (!r.width || !r.height) return;
  const dpr = window.devicePixelRatio || 1;
  canvas.width = r.width * dpr;
  canvas.height = r.height * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  draw();
}
window.addEventListener("resize", resizeCanvas);

const toWorld = (sx, sy) => ({ x: (sx - view.x) / view.scale, y: (sy - view.y) / view.scale });
const snapVal = (v) => (snapOn() ? Math.round(v / GRID) * GRID : v);

const blockType = (b) => TYPE_INDEX.get(b.type);
function blockTitle(b) {
  const t = blockType(b);
  if (b.name) return b.name;
  if (t.op === "file") return `File · ${b.props.path.split(/[\\/]/).pop() || "?"}`;
  if (t.custom) return t.label;
  return `${t.label} #${b.n}`;
}
// Output position = the triangle's tip (where connection lines start); the triangle's base is on the block edge
const outPortPos = (b, j) => {
  const p = geom(b).outs[j], dp = NOTCH_DEPTH * PORT_R;
  return { x: b.x + p.x + Math.cos(p.a) * dp, y: b.y + p.y + Math.sin(p.a) * dp, a: p.a };
};
const inPortPos = (b, i) => { const p = geom(b).ins[i]; return { x: b.x + p.x, y: b.y + p.y, a: p.a }; };
// Edited: a module whose script was changed, or a custom block whose settings differ from its defaults
// (the output name doesn't count).
function isEdited(b) {
  const t = blockType(b);
  if (!t.custom) return b.script !== t.script;
  // Compared with the settings the block was placed with (its defaults, or what a pre-made pipeline set)
  const base = b.baseProps || t.defaults;
  if (t.op === "publish") {
    const basePaths = new Map((base.slots || []).map((s) => [s.name, s.path]));
    return b.props.slots.some((s) => s.path !== (basePaths.get(s.name) ?? s.name));
  }
  return Object.keys(t.defaults).some((k) => k !== "outName" && b.props[k] !== base[k]);
}
const incoming = (b, i) => connections.find((c) => c.to === b && c.in === i);

function setSelected(item) {
  selected = item;
  updateSelectionPanel();
  draw();
}

// Output names become Nextflow variable names: letters, digits and _, not starting with a digit, unique.
const toIdentifier = (s) => (s || "").trim().replace(/[^A-Za-z0-9_]/g, "_").replace(/^(?=\d)/, "_") || "channel";
function uniqueOutName(base, except = null) {
  const taken = new Set(blocks.filter((b) => b.props && b !== except).map((b) => b.props.outName));
  let name = toIdentifier(base), n = 2;
  while (taken.has(name)) name = `${toIdentifier(base)}_${n++}`;
  return name;
}

function addBlock(type, x, y, name) {
  blockCounters[type.id] = (blockCounters[type.id] || 0) + 1;
  // Each block gets its own copy of the script, so editing it never touches the base module.
  const block = { kind: "block", id: ++nextBlockId, n: blockCounters[type.id], type: type.id, x, y, script: type.script };
  if (name) block.name = name;
  // Custom blocks carry settings instead of a script; their output name must be unique (it's a variable name)
  if (type.custom) block.props = { ...type.defaults, outName: uniqueOutName(type.defaults.outName) };
  if (type.op === "publish") block.props.slots = [];
  blocks.push(block);
  return block;
}

// ---------- Drawing ----------
function draw() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  ctx.fillStyle = "#6b6b6b";
  ctx.fillRect(0, 0, w, h);

  // Grid lines (minor + major every 5 cells); minor lines are hidden when zoomed far out
  const step = GRID * view.scale;
  const startX = ((view.x % step) + step) % step, startY = ((view.y % step) + step) % step;
  const firstIdxX = Math.round((startX - view.x) / step);
  const firstIdxY = Math.round((startY - view.y) / step);
  for (const major of [false, true]) {
    if (!major && step < 8) continue;
    ctx.beginPath();
    ctx.strokeStyle = major ? "#5a5a5a" : "#646464";
    ctx.lineWidth = 1;
    for (let x = startX, i = firstIdxX; x < w; x += step, i++) {
      if ((i % 5 === 0) === major) { ctx.moveTo(Math.round(x) + 0.5, 0); ctx.lineTo(Math.round(x) + 0.5, h); }
    }
    for (let y = startY, i = firstIdxY; y < h; y += step, i++) {
      if ((i % 5 === 0) === major) { ctx.moveTo(0, Math.round(y) + 0.5); ctx.lineTo(w, Math.round(y) + 0.5); }
    }
    ctx.stroke();
  }

  ctx.save();
  ctx.translate(view.x, view.y);
  ctx.scale(view.scale, view.scale);
  for (const c of connections) {
    drawConnection(outPortPos(c.from, c.out), inPortPos(c.to, c.in), blockType(c.from).color, c === selected);
  }
  // While dragging, the line snaps into a compatible input; over an incompatible one it turns red.
  let snapTo = null, draftColor = null;
  if (linkDraft) {
    const t = linkDraft.target;
    snapTo = t && linkDraft.ok ? inPortPos(t.block, t.in) : null;
    draftColor = t && !linkDraft.ok ? "#e5534b" : blockType(linkDraft.from).color;
    drawConnection(outPortPos(linkDraft.from, linkDraft.out), snapTo || linkDraft, draftColor, false, !snapTo);
  }
  for (const b of blocks) drawBlock(b, b === selected);
  // Ring around the input the connection would go into
  if (linkDraft?.target && linkDraft.target.in >= 0) {
    const p = inPortPos(linkDraft.target.block, linkDraft.target.in);
    ctx.beginPath();
    ctx.arc(p.x, p.y, PORT_R + 4, 0, Math.PI * 2);
    ctx.strokeStyle = linkDraft.ok ? "#ffffff" : "#e5534b";
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  // The connector triangle stays with the connection: it sits in the input notch it plugs into,
  // or follows the mouse while a connection is being dragged.
  for (const c of connections) drawConnector(inPortPos(c.to, c.in), blockType(c.from).color);
  if (linkDraft) drawConnector(snapTo || { x: linkDraft.x, y: linkDraft.y, a: Math.PI / 2 }, draftColor);
  ctx.restore();

  const pct = `${Math.round(view.scale * 100)}%`;
  $("statusZoom").textContent = pct;
  $("zoomLevel").textContent = pct;
  $("statusCounts").textContent = `${blocks.length} block${blocks.length === 1 ? "" : "s"} · ${connections.length} connection${connections.length === 1 ? "" : "s"}`;
  $("emptyHint").hidden = blocks.length > 0;
}

// Grey body with a border in the category colour; input names along the top, output names along the bottom.
const blockFill = (() => {
  const g = document.createElement("canvas").getContext("2d").createLinearGradient(0, 0, 0, BLOCK_H);
  g.addColorStop(0, "#3c3c40");
  g.addColorStop(1, "#2e2e32");
  return g;
})();
function drawBlock(b, isSelected) {
  const type = blockType(b);
  const g = geom(b); // per block: Publish widens as inputs are added
  ctx.save();
  ctx.translate(b.x, b.y);

  ctx.shadowColor = isSelected ? type.color : "rgba(0,0,0,0.4)";
  ctx.shadowBlur = isSelected ? 14 : 8;
  ctx.shadowOffsetY = isSelected ? 0 : 3;
  ctx.fillStyle = blockFill;
  ctx.fill(g.path);
  ctx.shadowColor = "transparent";
  ctx.lineWidth = isSelected ? 2.5 : 1.5;
  ctx.strokeStyle = type.color;
  ctx.stroke(g.path);

  for (const o of g.outs) drawConnector(o, type.color);

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  if (g.shape === "circle") { drawCircleLabels(b, g, type); ctx.restore(); return; }
  // Port names
  ctx.font = "10px 'Segoe UI', sans-serif";
  ctx.fillStyle = "#a3a3a9";
  const inPorts = ins(b);
  const room = Math.min(g.gap, g.w / Math.max(1, inPorts.length)) - 8;
  inPorts.forEach((p, i) => ctx.fillText(p.name, g.inX[i], 18, room));
  const outRoom = Math.min(PORT_GAP, g.w / Math.max(1, type.outputs.length)) - 8;
  type.outputs.forEach((_, j) => ctx.fillText(outLabel(b, j), g.outX[j], g.h - 17, outRoom));
  // Title
  ctx.fillStyle = "#f0f0f0";
  ctx.font = "600 13px 'Segoe UI', sans-serif";
  ctx.fillText(blockTitle(b), g.w / 2, inPorts.length ? 34 : 26, g.w - 44);

  // Pencil badge in the top-right corner when the block has been edited
  if (isEdited(b)) drawEditedBadge(g.w - 14, 13, type.color);
  drawStatusBadge(b, 12, 12);
  ctx.restore();
}

// Operator circle: name in the middle, output (channel) name under it, badges on the upper edge.
function drawCircleLabels(b, g, type) {
  ctx.fillStyle = "#f0f0f0";
  ctx.font = "600 13px Consolas, 'Segoe UI', monospace";
  ctx.fillText(blockTitle(b), g.cx, g.cy - 6, g.w - 16);
  ctx.fillStyle = "#a3a3a9";
  ctx.font = "10px 'Segoe UI', sans-serif";
  ctx.fillText(outLabel(b, 0), g.cx, g.cy + 11, g.w - 20);
  const k = g.R * 0.72;
  if (isEdited(b)) drawEditedBadge(g.cx + k, g.cy - k, type.color);
  drawStatusBadge(b, g.cx - k, g.cy - k);
}

// Result of the last stub run: running (blue), passed (green tick), failed (red cross)
function drawStatusBadge(b, x, y) {
  const status = runStatus.get(b.id);
  if (!status) return;
  const colors = { running: "#4fc1ff", completed: "#3fb950", failed: "#e5534b", error: "#e5534b" };
  ctx.beginPath();
  ctx.arc(x, y, 8, 0, Math.PI * 2);
  ctx.fillStyle = colors[status];
  ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.font = "bold 10px 'Segoe UI', sans-serif";
  ctx.fillText({ running: "…", completed: "✓", failed: "✕", error: "!" }[status], x, y + 0.5);
}

// Small rounded badge with a pencil, centred on (cx, cy)
function drawEditedBadge(cx, cy, color) {
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(cx - 9, cy - 8, 18, 16, 4);
  ctx.fillStyle = color;
  ctx.fill();
  // Pencil drawn as a short diagonal body with a tip, so it doesn't depend on fonts
  ctx.translate(cx, cy);
  ctx.rotate(-Math.PI / 4);
  ctx.fillStyle = "#1e1e1e";
  ctx.fillRect(-4.5, -1.6, 7, 3.2);           // body
  ctx.beginPath();                            // tip
  ctx.moveTo(2.5, -1.6); ctx.lineTo(5.5, 0); ctx.lineTo(2.5, 1.6); ctx.closePath();
  ctx.fill();
  ctx.fillRect(-6, -1.6, 1, 3.2);             // eraser end
  ctx.restore();
}

// The triangular connector, in the colour of the block it comes from. p is the middle of its flat base
// (on the block edge) and p.a the direction its tip points. Same size as an input notch.
function drawConnector(p, color) {
  const hw = NOTCH_HALF * PORT_R, dp = NOTCH_DEPTH * PORT_R;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate((p.a ?? Math.PI / 2) - Math.PI / 2); // the shape below points down (+y)
  ctx.beginPath();
  ctx.moveTo(-hw, 0);
  ctx.lineTo(hw, 0);
  ctx.lineTo(0, dp);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.lineJoin = "round";
  ctx.strokeStyle = "rgba(20, 20, 22, 0.6)";
  ctx.stroke();
  ctx.restore();
}

// Curved line from an output circle down into an input cutout.
function bezierPoints(a, b) {
  const bend = Math.max(40, Math.abs(b.y - a.y) / 2);
  return [a, { x: a.x, y: a.y + bend }, { x: b.x, y: b.y - bend }, b];
}
function drawConnection(a, b, color, isSelected, dashed = false) {
  const [p0, p1, p2, p3] = bezierPoints(a, b);
  ctx.save();
  ctx.lineCap = "round";
  ctx.setLineDash(dashed ? [6, 6] : []);
  ctx.beginPath();
  ctx.moveTo(p0.x, p0.y);
  ctx.bezierCurveTo(p1.x, p1.y, p2.x, p2.y, p3.x, p3.y);
  if (isSelected) { ctx.strokeStyle = "#fff"; ctx.lineWidth = 6; ctx.stroke(); }
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();
}

// ---------- Hit testing ----------
function distToSeg(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  const t = len2 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2)) : 0;
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}
// -> { block, out } for the output circle under p
function hitOutPort(p) {
  const tol = PORT_R + 3 / view.scale;
  for (let i = blocks.length - 1; i >= 0; i--) {
    const b = blocks[i];
    const j = blockType(b).outputs.findIndex((_, k) => { const o = outPortPos(b, k); return Math.hypot(p.x - o.x, p.y - o.y) <= tol; });
    if (j >= 0) return { block: b, out: j };
  }
  return null;
}
// -> { block, in } for the input cutout under p
function hitInPort(p) {
  const tol = PORT_R + 6 / view.scale;
  for (let i = blocks.length - 1; i >= 0; i--) {
    const b = blocks[i];
    const k = ins(b).findIndex((_, n) => { const o = inPortPos(b, n); return Math.hypot(p.x - o.x, p.y - o.y) <= tol; });
    if (k >= 0) return { block: b, in: k };
  }
  return null;
}
function hitBlock(p) {
  for (let i = blocks.length - 1; i >= 0; i--) {
    const b = blocks[i];
    const g = geom(b);
    if (g.shape === "circle") {
      if (Math.hypot(p.x - (b.x + g.cx), p.y - (b.y + g.cy)) <= g.R) return b;
    } else if (p.x >= b.x && p.x <= b.x + g.w && p.y >= b.y && p.y <= b.y + g.h) return b;
  }
  return null;
}
function hitConnection(p) {
  const tol = 6 / view.scale;
  for (let i = connections.length - 1; i >= 0; i--) {
    const c = connections[i];
    const [p0, p1, p2, p3] = bezierPoints(outPortPos(c.from, c.out), inPortPos(c.to, c.in));
    let prev = p0;
    for (let s = 1; s <= 24; s++) {
      const t = s / 24, u = 1 - t;
      const pt = {
        x: u * u * u * p0.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t * t * t * p3.x,
        y: u * u * u * p0.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t * t * t * p3.y,
      };
      if (distToSeg(p, prev, pt) <= 2 + tol) return c;
      prev = pt;
    }
  }
  return null;
}

// Work out which input of `block` a dragged output should plug into.
// Over a specific cutout: that input. Otherwise: the nearest compatible input, preferring free ones.
function pickTarget(wp) {
  const from = outTypes(linkDraft.from, linkDraft.out);
  const overPort = hitInPort(wp);
  if (overPort && overPort.block !== linkDraft.from) {
    return { target: overPort, ok: typesFit(from, inTypes(overPort.block, overPort.in)) };
  }
  const block = hitBlock(wp);
  if (!block || block === linkDraft.from) return { target: null, ok: false };
  const candidates = ins(block).map((p, i) => ({ i, p })).filter(({ i }) => typesFit(from, inTypes(block, i)))
    .sort((a, b) => (!!incoming(block, a.i) - !!incoming(block, b.i)) ||
      Math.abs(inPortPos(block, a.i).x - wp.x) - Math.abs(inPortPos(block, b.i).x - wp.x));
  if (!candidates.length) return { target: { block, in: -1 }, ok: false };
  return { target: { block, in: candidates[0].i }, ok: true };
}

function removeItem(item) {
  if (!item) return;
  if (item.kind === "connection") connections.splice(connections.indexOf(item), 1);
  if (item.kind === "block") {
    blocks.splice(blocks.indexOf(item), 1);
    closeTab(findTab(`block:${item.id}`));
    for (let i = connections.length - 1; i >= 0; i--) {
      if (connections[i].from === item || connections[i].to === item) connections.splice(i, 1);
    }
  }
  if (selected === item || (selected?.kind === "connection" && !connections.includes(selected))) selected = null;
  compactPublishBlocks();
  updateSelectionPanel();
}

// Publish output names must be unique across the whole workflow (they're names in the output {} block).
function uniqueSlotName(base, exceptSlot = null) {
  const taken = new Set(blocks.filter((b) => blockType(b).op === "publish")
    .flatMap((b) => b.props.slots).filter((s) => s !== exceptSlot).map((s) => s.name));
  let name = toIdentifier(base), n = 2;
  while (taken.has(name)) name = `${toIdentifier(base)}_${n++}`;
  return name;
}

// Drop Publish outputs whose connection was removed, and renumber the remaining connections.
// .mix inputs are renumbered the same way, so the free input is always last.
function compactPublishBlocks() {
  for (const b of blocks) {
    if (blockType(b).op !== "mix") continue;
    connections.filter((c) => c.to === b).sort((x, y) => x.in - y.in).forEach((c, i) => { c.in = i; });
  }
  for (const b of blocks) {
    if (blockType(b).op !== "publish") continue;
    const kept = [];
    b.props.slots.forEach((slot, i) => {
      const c = incoming(b, i);
      if (!c) return;
      c.in = kept.length;
      kept.push(slot);
    });
    b.props.slots = kept;
  }
}

// ---------- Zoom and pan ----------
const MIN_ZOOM = 0.2, MAX_ZOOM = 4;
function zoomAt(sx, sy, factor) {
  const newScale = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, view.scale * factor));
  const f = newScale / view.scale;
  view.x = sx - (sx - view.x) * f;
  view.y = sy - (sy - view.y) * f;
  view.scale = newScale;
  draw();
}
const viewCenter = () => ({ x: canvas.clientWidth / 2, y: canvas.clientHeight / 2 });
function panBy(dx, dy) { view.x += dx; view.y += dy; draw(); }

function blocksBounds(list) {
  return {
    minX: Math.min(...list.map((b) => b.x)),
    maxX: Math.max(...list.map((b) => b.x + geom(b).w)),
    minY: Math.min(...list.map((b) => b.y - PORT_R)),
    maxY: Math.max(...list.map((b) => b.y + geom(b).h + PORT_R)),
  };
}

// Zoom and centre so every block is visible.
function fitToBlocks() {
  if (!blocks.length) { view.scale = 1; view.x = 60; view.y = 60; draw(); return; }
  const pad = 60;
  const { minX, maxX, minY, maxY } = blocksBounds(blocks);
  const w = canvas.clientWidth, h = canvas.clientHeight;
  view.scale = Math.min(1.5, Math.max(MIN_ZOOM, Math.min((w - pad * 2) / (maxX - minX), (h - pad * 2) / (maxY - minY))));
  view.x = w / 2 - ((minX + maxX) / 2) * view.scale;
  view.y = h / 2 - ((minY + maxY) / 2) * view.scale;
  draw();
}

$("zoomIn").onclick = () => { const c = viewCenter(); zoomAt(c.x, c.y, 1.25); };
$("zoomOut").onclick = () => { const c = viewCenter(); zoomAt(c.x, c.y, 1 / 1.25); };
$("zoomLevel").onclick = () => { const c = viewCenter(); zoomAt(c.x, c.y, 1 / view.scale); };
$("zoomFit").onclick = fitToBlocks;
$("clearAll").onclick = () => {
  [...blocks].forEach((b) => closeTab(findTab(`block:${b.id}`)));
  blocks.length = 0; connections.length = 0;
  runStatus.clear();
  for (const k of Object.keys(blockCounters)) delete blockCounters[k]; // numbering starts again at #1
  setSelected(null);
};

canvas.addEventListener("wheel", (e) => {
  e.preventDefault();
  if (e.shiftKey) { panBy(-(e.deltaY || e.deltaX), 0); return; }                 // Shift+scroll: sideways
  zoomAt(e.offsetX, e.offsetY, Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015))); // scroll / pinch: zoom
}, { passive: false });

// ---------- Dropping modules and pipelines from the sidebar ----------
const DROP_TYPES = ["application/x-pipebuilder-block", "application/x-pipebuilder-pipeline"];
canvas.addEventListener("dragover", (e) => {
  if (DROP_TYPES.some((t) => e.dataTransfer.types.includes(t))) {
    e.preventDefault();
    e.dataTransfer.dropEffect = "copy";
  }
});
canvas.addEventListener("drop", (e) => {
  const rect = canvas.getBoundingClientRect();
  const p = toWorld(e.clientX - rect.left, e.clientY - rect.top);
  const moduleId = e.dataTransfer.getData("application/x-pipebuilder-block");
  const pipelineId = e.dataTransfer.getData("application/x-pipebuilder-pipeline");
  if (moduleId) {
    const type = BLOCK_TYPES.find((t) => t.id === moduleId);
    if (!type || type.errors.length) return;
    e.preventDefault();
    const g = geom(type);
    setSelected(addBlock(type, snapVal(p.x - g.w / 2), snapVal(p.y - g.h / 2)));
  } else if (pipelineId) {
    const pl = PIPELINES.find((x) => x.id === pipelineId);
    if (!pl || pl.errors.length) return;
    e.preventDefault();
    addPipeline(pl, p);
  }
});

// Add every block and connection of a pre-made pipeline, centred on point p.
// pipeline.json: { blocks: [{ key, module, name?, x, y }], connections: [{ from, out, to, in }] }
// where out/in are port names from the modules' description.md files.
// Custom blocks can be listed too: { key, module: "custom:map", props: { outName, closure, ... } }.
// A File block can name an example file in the pipeline folder ("stubFile") that stub runs use when the
// real file isn't in the project. Publish blocks list their outputs in props.slots: [{ name, path }].
async function addPipeline(pl, p) {
  const problems = [];
  const specs = pl.graph.blocks.filter((s) => {
    const ok = BLOCK_TYPES.some((t) => t.id === s.module && !t.errors.length);
    if (!ok) problems.push(`unknown or broken module "${s.module}"`);
    return ok;
  });
  if (!specs.length) { flashStatus(`Couldn't add ${pl.title}: ${problems.join("; ")}`, true); return; }
  const minX = Math.min(...specs.map((s) => s.x)), minY = Math.min(...specs.map((s) => s.y));
  const maxX = Math.max(...specs.map((s) => s.x + geom(BLOCK_TYPES.find((t) => t.id === s.module)).w));
  const maxY = Math.max(...specs.map((s) => s.y + geom(BLOCK_TYPES.find((t) => t.id === s.module)).h));
  const ox = snapVal(p.x - (minX + maxX) / 2) - minX, oy = snapVal(p.y - (minY + maxY) / 2) - minY;

  const byKey = new Map();
  const slotRenames = new Map(); // Publish block -> { name in pipeline.json: name on the grid }
  for (const s of specs) {
    const type = BLOCK_TYPES.find((t) => t.id === s.module);
    const block = addBlock(type, s.x + ox, s.y + oy, s.name);
    if (type.custom && s.props) {
      Object.assign(block.props, JSON.parse(JSON.stringify(s.props)));
      if (s.props.outName) block.props.outName = uniqueOutName(s.props.outName, block);
      if (type.op === "publish") {
        // Names only change if another Publish block on the grid already uses them
        const specSlots = block.props.slots;
        block.props.slots = [];
        const rename = {};
        for (const sl of specSlots) {
          const name = uniqueSlotName(sl.name);
          block.props.slots.push({ name, path: sl.path || sl.name });
          rename[sl.name] = name;
        }
        slotRenames.set(block, rename);
      }
    }
    if (type.custom) block.baseProps = JSON.parse(JSON.stringify(block.props));
    // Pipeline-specific settings for a module: find/replace edits to this block's own copy of the script
    // (the base channel module is unchanged; the block shows the edited badge)
    for (const edit of (!type.custom && s.scriptEdits) || []) {
      if (block.script.includes(edit.find)) block.script = block.script.replace(edit.find, edit.replace);
      else problems.push(`${s.key}: couldn't apply a script edit (text not found)`);
    }
    if (s.stubFile) {
      const res = await api.readLibraryFile("pipelines", [pl.id, s.stubFile]);
      if (res.ok) block.props.stubContent = res.content;
      else problems.push(`${s.key}: couldn't read ${s.stubFile}`);
    }
    byKey.set(s.key, block);
  }
  let added = 0;
  for (const c of pl.graph.connections) {
    const from = byKey.get(c.from), to = byKey.get(c.to);
    if (!from || !to) { problems.push(`connection ${c.from} → ${c.to} skipped`); continue; }
    const out = blockType(from).outputs.findIndex((x) => x.name === c.out);
    const inName = slotRenames.get(to)?.[c.in] ?? c.in;
    const mixIn = { left: 0, right: 1 }[inName] ?? (/^in\d+$/.test(inName) ? +inName.slice(2) - 1 : -1);
    const inn = blockType(to).op === "mix" ? mixIn : ins(to).findIndex((x) => x.name === inName);
    if (out < 0 || inn < 0) { problems.push(`no port ${c.from}.${c.out} → ${c.to}.${c.in}`); continue; }
    if (!typesFit(outTypes(from, out), inTypes(to, inn))) { problems.push(`${c.from}.${c.out} doesn't fit ${c.to}.${c.in}`); continue; }
    connections.push({ kind: "connection", from, out, to, in: inn });
    added++;
  }
  compactPublishBlocks();
  setSelected(null);
  // Bring the whole pipeline into view if it doesn't fit
  const nb = [...byKey.values()];
  const bb = blocksBounds(nb);
  const tl = { x: view.x + bb.minX * view.scale, y: view.y + bb.minY * view.scale };
  const br = { x: view.x + bb.maxX * view.scale, y: view.y + bb.maxY * view.scale };
  if (tl.x < 0 || tl.y < 0 || br.x > canvas.clientWidth || br.y > canvas.clientHeight) fitToBlocks();
  flashStatus(problems.length
    ? `Added ${pl.title} with problems: ${problems.join("; ")}`
    : `Added ${pl.title}: ${nb.length} blocks, ${added} connections`, problems.length > 0);
}

// ---------- Mouse controls ----------
// Left-drag: empty space pans, a block moves, an output circle connects. Middle-drag or Space+drag always pans.
// Right-click a block: edit its script.
let drag = null;
let spaceDown = false;

function hoverCursor(wp) {
  if (spaceDown) return "grab";
  if (hitOutPort(wp)) return "crosshair";
  if (hitBlock(wp)) return "move";
  if (hitConnection(wp)) return "pointer";
  return "grab";
}

// Tooltip text for whatever port is under the mouse
function portTooltip(wp) {
  const o = hitOutPort(wp);
  if (o) { const p = blockType(o.block).outputs[o.out]; return `Output ${outLabel(o.block, o.out)} (${outTypes(o.block, o.out).join(" | ")}): ${p.text.replace(/`/g, "")}\nDrag to connect.`; }
  const i = hitInPort(wp);
  if (i) {
    const p = ins(i.block)[i.in];
    const c = incoming(i.block, i.in);
    const from = c ? `\nConnected from ${blockTitle(c.from)} · ${outLabel(c.from, c.out)}` : "\nNot connected";
    return `Input ${p.name} (${p.type}): ${p.text.replace(/`/g, "")}${from}`;
  }
  return "";
}

canvas.addEventListener("pointerdown", (e) => {
  if (e.button === 2) return; // handled by contextmenu
  canvas.setPointerCapture(e.pointerId);
  const sp = { x: e.offsetX, y: e.offsetY };
  const wp = toWorld(sp.x, sp.y);
  const startPan = () => {
    drag = { mode: "pan", sx: sp.x, sy: sp.y, vx: view.x, vy: view.y, moved: false };
    canvas.style.cursor = "grabbing";
  };

  if (e.button === 1 || spaceDown) { e.preventDefault(); startPan(); return; }
  if (e.button !== 0) return;

  const port = hitOutPort(wp);
  if (port) {
    linkDraft = { from: port.block, out: port.out, x: wp.x, y: wp.y, target: null, ok: false };
    drag = { mode: "link" };
    return;
  }
  const block = hitBlock(wp);
  if (block) {
    blocks.splice(blocks.indexOf(block), 1); // bring to front
    blocks.push(block);
    setSelected(block);
    drag = { mode: "moveBlock", dx: wp.x - block.x, dy: wp.y - block.y };
    return;
  }
  const conn = hitConnection(wp);
  if (conn) { setSelected(conn); return; }
  startPan(); // empty space: pan (a click without dragging clears the selection)
});

canvas.addEventListener("pointermove", (e) => {
  const sp = { x: e.offsetX, y: e.offsetY };
  const wp = toWorld(sp.x, sp.y);
  $("statusPos").textContent = `X: ${Math.round(wp.x)}  Y: ${Math.round(wp.y)}`;
  if (!drag) {
    canvas.style.cursor = hoverCursor(wp);
    canvas.title = portTooltip(wp);
    return;
  }

  if (drag.mode === "pan") {
    if (Math.abs(sp.x - drag.sx) + Math.abs(sp.y - drag.sy) > 3) drag.moved = true;
    view.x = drag.vx + (sp.x - drag.sx);
    view.y = drag.vy + (sp.y - drag.sy);
  } else if (drag.mode === "moveBlock" && selected) {
    selected.x = snapVal(wp.x - drag.dx);
    selected.y = snapVal(wp.y - drag.dy);
  } else if (drag.mode === "link") {
    linkDraft.x = wp.x; linkDraft.y = wp.y;
    Object.assign(linkDraft, pickTarget(wp));
  }
  draw();
});

canvas.addEventListener("pointerup", (e) => {
  if (drag?.mode === "pan" && !drag.moved) setSelected(null);
  if (drag?.mode === "link" && linkDraft.target) finishLink();
  linkDraft = null;
  drag = null;
  canvas.style.cursor = hoverCursor(toWorld(e.offsetX, e.offsetY));
  draw();
});

function finishLink() {
  const { from, out, target } = linkDraft;
  const toType = blockType(target.block);
  if (!linkDraft.ok) {
    const why = target.in >= 0
      ? `${toType.label} input "${ins(target.block)[target.in].name}" takes ${inTypes(target.block, target.in).join(" | ")}`
      : ins(target.block).length ? `${toType.label} takes ${typeList(ins(target.block))}` : `${toType.label} has no inputs`;
    flashStatus(`Can't connect: ${blockTitle(from)} "${outLabel(from, out)}" is ${outTypes(from, out).join(" | ")}, but ${why}`, true);
    return;
  }
  // Dropped on Publish's free "+" input: it becomes a new published output (and a new free input appears)
  if (toType.op === "publish" && target.in === target.block.props.slots.length) {
    if (connections.some((c) => c.to === target.block && c.from === from && c.out === out)) {
      flashStatus(`${outLabel(from, out)} is already published by this block`);
      return;
    }
    // Default name: tool + output (busco_results, fastqc_html); custom blocks use their output name
    // e.g. "deeptools/bamcoverage" -> "bamcoverage", "busco/busco" -> "busco"
    const label = outLabel(from, out), tool = blockType(from).name || blockType(from).id;
    const base = isCustom(from) || tool.includes(label) ? (isCustom(from) ? label : tool) : `${tool}_${label}`;
    const name = uniqueSlotName(base);
    target.block.props.slots.push({ name, path: name });
  }
  const existing = incoming(target.block, target.in);
  if (existing && existing.from === from && existing.out === out) return;
  if (existing) {
    connections.splice(connections.indexOf(existing), 1);
    flashStatus(`Replaced the connection into ${blockTitle(target.block)} "${ins(target.block)[target.in].name}" (an input takes one channel)`);
  }
  connections.push({ kind: "connection", from, out, to: target.block, in: target.in });
  if (selected === target.block) updateSelectionPanel();
}

canvas.addEventListener("contextmenu", (e) => {
  e.preventDefault();
  const block = hitBlock(toWorld(e.offsetX, e.offsetY));
  if (!block) return;
  setSelected(block);
  if (isCustom(block)) {
    // Custom blocks have settings rather than a script: point at them in the right-hand panel
    const first = $("customSettings").querySelector("input, textarea, select");
    first?.focus();
    first?.select?.();
    flashStatus(`Edit ${blockTitle(block)} in the panel on the right`);
  } else {
    openBlockEditor(block);
  }
});
canvas.addEventListener("mousedown", (e) => { if (e.button === 1) e.preventDefault(); }); // no autoscroll icon

// ---------- Selection panel (right side) ----------
function portRow(label, value, title) {
  const row = document.createElement("div");
  row.className = "sel-row";
  const a = document.createElement("span");
  a.textContent = label;
  const b = document.createElement("span");
  b.textContent = value;
  if (title) row.title = title;
  row.append(a, b);
  return row;
}
function sectionLabel(text) {
  const h = document.createElement("div");
  h.className = "sel-section";
  h.textContent = text;
  return h;
}

function updateSelectionPanel() {
  const isBlock = selected?.kind === "block";
  const custom = isBlock && isCustom(selected);
  $("selectionEmpty").hidden = !!selected;
  $("selectionInfo").hidden = !selected;
  const ports = $("selPorts");
  ports.replaceChildren();
  $("customSettings").replaceChildren();
  if (!selected) return;
  if (isBlock) {
    const t = blockType(selected);
    $("selTitle").textContent = blockTitle(selected);
    $("selTitle").style.borderLeftColor = t.color;
    const inPorts = t.op === "publish" ? ins(selected).slice(0, -1) : ins(selected);
    ports.appendChild(sectionLabel(`Inputs (${inPorts.length})`));
    if (!inPorts.length) ports.appendChild(portRow("none", t.op === "publish" ? "connect a channel" : "source block"));
    inPorts.forEach((p, i) => {
      const c = incoming(selected, i);
      ports.appendChild(portRow(`● ${p.name}`, c ? `← ${blockTitle(c.from)}` : `${inTypes(selected, i).join(" | ")} · open`, p.text));
    });
    ports.appendChild(sectionLabel(`Outputs (${t.outputs.length})`));
    t.outputs.forEach((p, j) => {
      const n = connections.filter((c) => c.from === selected && c.out === j).length;
      ports.appendChild(portRow(`● ${outLabel(selected, j)}`, `${outTypes(selected, j).join(" | ")}${n ? ` · → ${n}` : ""}`, p.text));
    });
    $("selScript").textContent = isEdited(selected) ? "Edited" : "Base";
    if (custom) renderCustomSettings(selected);
    if (t.project) {
      const btn = document.createElement("button");
      btn.className = "wide";
      btn.textContent = "✎ Edit block definition…";
      btn.title = `Change this project block (${t.dir}/). Every copy on the grid follows the change unless its script was edited.`;
      btn.addEventListener("click", () => openBlockDialog(t));
      $("customSettings").appendChild(btn);
    }
  } else {
    const c = selected;
    $("selTitle").textContent = "Connection";
    $("selTitle").style.borderLeftColor = blockType(c.from).color;
    ports.appendChild(portRow("From", `${blockTitle(c.from)} · ${outLabel(c.from, c.out)}`));
    ports.appendChild(portRow("To", `${blockTitle(c.to)} · ${ins(c.to)[c.in].name}`));
    const outs = outTypes(c.from, c.out), ins = inTypes(c.to, c.in);
    ports.appendChild(portRow("Type", (outs.includes("any") ? ins : outs.filter((x) => ins.includes(x) || ins.includes("any"))).join(", ")));
  }
  $("selScriptRow").hidden = !isBlock || custom;
  $("selEdit").hidden = !isBlock || custom;
}

// Settings form + documentation for a custom block (File, Value, operators)
function renderCustomSettings(b) {
  const t = blockType(b);
  const box = $("customSettings");
  const field = (label, el, hint) => {
    const wrap = document.createElement("label");
    wrap.className = "cs-field";
    const span = document.createElement("span");
    span.textContent = label;
    wrap.append(span, el);
    if (hint) { const h = document.createElement("small"); h.textContent = hint; wrap.appendChild(h); }
    box.appendChild(wrap);
    return el;
  };
  const changed = () => { draw(); updateSelectionPanelKeepFocus(); };

  // Publish: one row per published output (name in the output {} block, and its folder under results/)
  if (t.op === "publish") {
    const label = document.createElement("div");
    label.className = "sel-section";
    label.textContent = b.props.slots.length ? "Published outputs" : "Connect channels to the + input to publish them";
    box.appendChild(label);
    b.props.slots.forEach((slot, i) => {
      const c = incoming(b, i);
      const row = document.createElement("div");
      row.className = "pub-row";
      const from = document.createElement("div");
      from.className = "pub-from";
      from.textContent = c ? `← ${blockTitle(c.from)} · ${outLabel(c.from, c.out)}` : "";
      const nameEl = Object.assign(document.createElement("input"), { type: "text", value: slot.name, spellcheck: false, title: "Output name" });
      const pathEl = Object.assign(document.createElement("input"), { type: "text", value: slot.path, spellcheck: false, title: "Folder under results/" });
      const prefix = document.createElement("span");
      prefix.textContent = "results/";
      const pathWrap = document.createElement("div");
      pathWrap.className = "cs-row pub-path";
      pathWrap.append(prefix, pathEl);
      row.append(from, nameEl, pathWrap);
      box.appendChild(row);
      nameEl.addEventListener("change", () => {
        const followPath = slot.path === slot.name;
        slot.name = uniqueSlotName(nameEl.value, slot);
        if (followPath) slot.path = slot.name;
        changed();
        updateSelectionPanel();
      });
      pathEl.addEventListener("change", () => { slot.path = pathEl.value.trim().replace(/^[\\/]+/, "") || slot.name; changed(); });
    });
  }

  // Output name (the channel's variable name in main.nf)
  if (t.op !== "publish") {
    const name = field("Output name", Object.assign(document.createElement("input"), { type: "text", value: b.props.outName, spellcheck: false }),
      "Becomes the channel's name in the generated main.nf.");
    name.addEventListener("input", () => { b.props.outName = toIdentifier(name.value); draw(); });
    name.addEventListener("change", () => { b.props.outName = uniqueOutName(name.value, b); name.value = b.props.outName; changed(); });
  }

  if (t.op === "file") {
    const row = document.createElement("div");
    row.className = "cs-row";
    const pathEl = Object.assign(document.createElement("input"), { type: "text", value: b.props.path, spellcheck: false });
    const browse = Object.assign(document.createElement("button"), { textContent: "Browse…" });
    row.append(pathEl, browse);
    field("Path", row, "Relative to the project folder (e.g. data/reads.fastq.gz). Globs like data/*.fasta work.");
    pathEl.addEventListener("input", () => { b.props.path = pathEl.value; draw(); });
    pathEl.addEventListener("change", changed);
    browse.addEventListener("click", async () => {
      const file = await api.chooseFile();
      if (!file) return;
      b.props.path = projectRelative(file);
      pathEl.value = b.props.path;
      changed();
    });
  }
  if (t.op === "value") {
    const v = field("Value", Object.assign(document.createElement("input"), { type: "text", value: b.props.value, spellcheck: false }));
    v.addEventListener("input", () => { b.props.value = v.value; draw(); });
    v.addEventListener("change", changed);
  }
  if (t.op === "map" || t.op === "filter" || t.op === "flatMap") {
    const hints = {
      map: "Returns the new item. { id, file -> ... } unpacks a tuple.",
      filter: "Returns true to keep the item.",
      flatMap: "Returns a list; each element becomes its own item.",
    };
    const code = field("Closure", Object.assign(document.createElement("textarea"), { value: b.props.closure, spellcheck: false, rows: 3 }), hints[t.op]);
    code.addEventListener("input", () => { b.props.closure = code.value; draw(); });
    code.addEventListener("change", changed);
  }
  if (t.op === "splitCsv") {
    const opts = field("Options", Object.assign(document.createElement("input"), { type: "text", value: b.props.options, spellcheck: false }),
      "Passed to splitCsv(...), e.g. header: true or header: true, sep: '\\t'");
    opts.addEventListener("input", () => { b.props.options = opts.value; draw(); });
    opts.addEventListener("change", changed);
  }

  // Output type, used to check connections (Publish has no output)
  if (t.op !== "publish") {
    const sel = document.createElement("select");
    const options = t.op === "file" || t.op === "value" ? ["any", ...knownTypes()] : ["auto", "any", ...knownTypes()];
    for (const o of [...new Set([...options, b.props.type])]) {
      sel.appendChild(Object.assign(document.createElement("option"), { value: o, textContent: o === "auto" ? "auto (from input / any)" : o, selected: o === b.props.type }));
    }
    field(t.op === "file" || t.op === "value" ? "Type" : "Output type", sel, "Used to check which inputs this can connect to.");
    sel.addEventListener("change", () => { b.props.type = sel.value; changed(); });
  }

  // Documentation
  const doc = document.createElement("div");
  doc.className = "cs-doc";
  const p = document.createElement("p");
  p.textContent = t.doc;
  const ex = document.createElement("pre");
  ex.textContent = t.example;
  const exLabel = document.createElement("div");
  exLabel.className = "sel-section";
  exLabel.textContent = "Example";
  doc.append(p, exLabel, ex);
  box.appendChild(doc);

  const reset = Object.assign(document.createElement("button"), { textContent: "Reset settings", disabled: !isEdited(b) });
  reset.className = "cs-reset";
  reset.addEventListener("click", () => {
    const base = b.baseProps || t.defaults;
    if (t.op === "publish") {
      const basePaths = new Map((base.slots || []).map((s) => [s.name, s.path]));
      b.props.slots.forEach((s) => { s.path = basePaths.get(s.name) ?? s.name; }); // keep the connections
    } else {
      b.props = { ...JSON.parse(JSON.stringify(base)), outName: b.props.outName, stubContent: b.props.stubContent };
    }
    changed();
    updateSelectionPanel();
  });
  box.appendChild(reset);
}

// Refresh the read-only parts of the panel without rebuilding the form you're typing in
function updateSelectionPanelKeepFocus() {
  const active = document.activeElement;
  if (active && $("customSettings").contains(active)) {
    $("selTitle").textContent = blockTitle(selected);
    return;
  }
  updateSelectionPanel();
}

// Paths inside the open project are stored relative to it (they work in Docker stub runs too)
function projectRelative(file) {
  const root = currentProject?.path;
  if (!root) return file;
  const norm = (s) => s.split("\\").join("/");
  const f = norm(file), r = norm(root).replace(/\/$/, "");
  return f.toLowerCase().startsWith(r.toLowerCase() + "/") ? f.slice(r.length + 1) : file;
}

$("selEdit").onclick = () => { if (selected?.kind === "block") openBlockEditor(selected); };
$("selDelete").onclick = () => { removeItem(selected); draw(); };

// ---------- Per-block script editor ----------
let editingBlock = null;
const scriptText = $("scriptText");
const scriptGutter = $("scriptGutter");

function openBlockEditor(block) {
  const key = `block:${block.id}`;
  activateTab(findTab(key) || makeTab(key, `${blockTitle(block)} · main.nf`));
}

function showBlockEditor(block) {
  editingBlock = block;
  setView("block");
  const type = blockType(block);
  $("scriptTitle").textContent = `${blockTitle(block)} · main.nf`;
  $("scriptTitle").style.borderLeftColor = type.color;
  scriptText.value = block.script;
  updateEditorState();
  renderScriptInfo(type);
  scriptText.focus();
}

function updateEditorState() {
  scriptGutter.textContent = lineNumbers(scriptText.value);
  const modified = isEdited(editingBlock);
  const badge = $("scriptBadge");
  badge.textContent = modified ? "Edited for this block" : "Same as base module";
  badge.classList.toggle("modified", modified);
  $("scriptReset").disabled = !modified;
}

// Inputs, outputs and parameters from the module's description.md
function renderScriptInfo(type) {
  const info = $("scriptInfo");
  info.replaceChildren();
  for (const [title, items] of [["Input", type.inputs], ["Output", type.outputs], ["Parameters", type.parameters]]) {
    const h = document.createElement("h4");
    h.textContent = title;
    info.appendChild(h);
    if (!items.length) {
      const p = document.createElement("p");
      p.className = "muted";
      p.textContent = "None";
      info.appendChild(p);
    }
    for (const item of items) {
      const row = document.createElement("div");
      row.className = "info-item";
      const name = document.createElement("code");
      name.textContent = item.name;
      const meta = document.createElement("span");
      meta.className = "info-meta";
      meta.textContent = item.meta;
      const text = document.createElement("div");
      text.className = "info-text";
      text.textContent = item.text.replace(/`/g, "");
      row.append(name, meta, text);
      info.appendChild(row);
    }
  }
}

scriptText.addEventListener("input", () => {
  if (!editingBlock) return;
  editingBlock.script = scriptText.value; // only this block's copy changes
  updateEditorState();
  if (selected === editingBlock) updateSelectionPanel();
});
scriptText.addEventListener("scroll", () => { scriptGutter.scrollTop = scriptText.scrollTop; });
scriptText.addEventListener("keydown", (e) => {
  if (e.key === "Tab") { // indent instead of moving focus
    e.preventDefault();
    scriptText.setRangeText("    ", scriptText.selectionStart, scriptText.selectionEnd, "end");
    scriptText.dispatchEvent(new Event("input"));
  }
});
$("scriptReset").addEventListener("click", () => {
  if (!editingBlock) return;
  editingBlock.script = blockType(editingBlock).script;
  scriptText.value = editingBlock.script;
  updateEditorState();
  if (selected === editingBlock) updateSelectionPanel();
});

// ---------- File menu ----------
const fileMenu = $("fileMenu");
fileMenu.querySelector(".menu-label").addEventListener("click", (e) => {
  e.stopPropagation();
  fileMenu.classList.toggle("open");
});
document.addEventListener("click", () => fileMenu.classList.remove("open"));
$("menuNewProject").addEventListener("click", () => { fileMenu.classList.remove("open"); openNewProjectDialog(); });
$("menuOpenProject").addEventListener("click", () => { fileMenu.classList.remove("open"); openProject(); });
$("emptyNewProject").addEventListener("click", () => openNewProjectDialog());
$("emptyOpenProject").addEventListener("click", () => openProject());

// ---------- New Project dialog ----------
const np = {
  modal: $("newProjectModal"),
  name: $("npName"),
  location: $("npLocation"),
  subfolder: $("npSubfolder"),
  path: $("npPath"),
  error: $("npError"),
  create: $("npCreate"),
};
const isDialogOpen = () => !np.modal.hidden;

function updateNewProjectPreview() {
  const loc = np.location.value;
  const name = np.name.value.trim();
  np.name.disabled = !np.subfolder.checked;
  const sep = loc.includes("\\") ? "\\" : "/";
  const target = np.subfolder.checked && name ? `${loc.replace(/[\\/]$/, "")}${sep}${name}` : loc;
  np.path.textContent = loc ? target : "Choose a location to see where the project will be created.";
  np.create.disabled = !loc || (np.subfolder.checked && !name);
}

function openNewProjectDialog() {
  np.error.textContent = "";
  np.modal.hidden = false;
  updateNewProjectPreview();
  np.name.focus();
  np.name.select();
}
const closeNewProjectDialog = () => { np.modal.hidden = true; };

np.name.addEventListener("input", updateNewProjectPreview);
np.subfolder.addEventListener("change", updateNewProjectPreview);
$("npCancel").addEventListener("click", closeNewProjectDialog);
np.modal.addEventListener("mousedown", (e) => { if (e.target === np.modal) closeNewProjectDialog(); });

$("npBrowse").addEventListener("click", async () => {
  const folder = await api.chooseFolder();
  if (folder) { np.location.value = folder; updateNewProjectPreview(); }
});

np.create.addEventListener("click", async () => {
  np.error.textContent = "";
  np.create.disabled = true;
  const result = await api.createProject({
    location: np.location.value,
    name: np.name.value.trim(),
    createSubfolder: np.subfolder.checked,
  });
  if (result.ok) {
    showProject(result);
    closeNewProjectDialog();
    openProjectPipeline();
  } else {
    np.error.textContent = result.error;
    np.create.disabled = false;
  }
});

// ---------- Project blocks: the New block dialog ----------
// The form is turned into main.nf + description.md in the same format as the built-in channels and saved
// in <project>/blocks/<folder>/<id>/, with block.json holding the form so the block can be edited later.
let projectBlocksReady = Promise.resolve();
async function loadProjectBlocks() {
  const list = currentProject ? (await api?.listProjectBlocks()) || [] : [];
  PROJECT_TYPES = list.map((m) => withSearchText({ ...m, color: categoryColor(m.category) }));
  rebuildTypes();
  renderChannels();
  return PROJECT_TYPES;
}

const bk = {
  modal: $("blockModal"),
  editing: null,         // the project block type being edited, or null for a new block
  form: null,
  previewFile: "main.nf",
};
const BLOCK_ROOTS = new Set(["task", "args", "params", "workflow", "projectDir", "moduleDir", "launchDir"]);
const RESERVED_NAMES = new Set(["sample_id", "args", "task", "params", "path", "val", "tuple", "file", "env", "stdout", "in", "def",
  "if", "else", "for", "while", "return", "new", "true", "false", "null", "input", "output", "script", "stub", "it", "workflow", "process"]);
const PORT_KINDS = { file: "File", indexed: "File + index", value: "Value" };
const blockSlug = (s) => (s || "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 64);
const normType = (t) => (t || "").toLowerCase().split("|").map((x) => x.trim()).filter(Boolean).join(" | ") || "any";

function emptyBlockForm() {
  return {
    label: "", id: "", category: CATEGORIES[0]?.category || "01_custom", summary: "", homepage: "",
    conda: "", container: "", resources: "process_medium",
    inputs: [{ name: "input", kind: "file", type: "", text: "" }],
    outputs: [{ name: "output", kind: "file", type: "", pattern: "${sample_id}.txt", text: "" }],
    command: "", params: [],
  };
}

// The variable holding the ID (sample name) that's passed on with every output
const idVar = (f) => (f.inputs[0]?.kind === "value" ? f.inputs[0].name : "sample_id");
// Names the command may use: ${sample_id}, each input (and its index / id), task, args, ...
function blockVars(f) {
  const vars = [idVar(f)];
  f.inputs.forEach((p, i) => {
    vars.push(p.name);
    if (p.kind === "indexed") vars.push(`${p.name}_index`);
    if (i > 0 && p.kind !== "value") vars.push(`${p.name}_id`);
  });
  return [...new Set(vars)];
}

// Everything wrong with the form, as { field, message } (field: an element id or a row key like "in0.name")
function checkBlockForm(f) {
  const errs = [];
  const err = (field, message) => errs.push({ field, message });
  if (!f.label.trim()) err("bkLabel", "Give the block a name.");
  if (!f.id) err("bkLabel", "The name needs at least one letter or number.");
  else if (!bk.editing && PROJECT_TYPES.some((t) => t.name === f.id)) err("bkLabel", `This project already has a block with the id "${f.id}". Choose another name.`);
  if (!f.inputs.length) err("bkInputs", "Add at least one input. A block that starts a pipeline can take a Value input (e.g. an accession).");
  if (!f.outputs.length) err("bkOutputs", "Add at least one output.");
  const ident = /^[A-Za-z][A-Za-z0-9_]*$/;
  const seen = new Set();
  f.inputs.forEach((p, i) => {
    const names = [p.name, ...(p.kind === "indexed" ? [`${p.name}_index`] : []), ...(i > 0 && p.kind !== "value" ? [`${p.name}_id`] : [])];
    if (!ident.test(p.name)) err(`in${i}.name`, `Input ${i + 1}: names use letters, numbers and _ and start with a letter.`);
    else if (RESERVED_NAMES.has(p.name)) err(`in${i}.name`, `Input ${i + 1}: "${p.name}" is reserved in Nextflow; choose another name.`);
    else if (names.some((n) => seen.has(n))) err(`in${i}.name`, `Input ${i + 1}: "${p.name}" is used twice.`);
    names.forEach((n) => seen.add(n));
  });
  const outSeen = new Set();
  f.outputs.forEach((p, i) => {
    if (!ident.test(p.name)) err(`out${i}.name`, `Output ${i + 1}: names use letters, numbers and _ and start with a letter.`);
    else if (outSeen.has(p.name)) err(`out${i}.name`, `Output ${i + 1}: "${p.name}" is used twice.`);
    outSeen.add(p.name);
    if (!p.pattern.trim()) err(`out${i}.pattern`, `Output ${i + 1}: say which file(s) the command writes, e.g. \${sample_id}.bam.`);
    else if (/["\\`]/.test(p.pattern)) err(`out${i}.pattern`, `Output ${i + 1}: the file pattern can't contain quotes or backslashes.`);
  });
  for (const [k, list] of [["in", f.inputs], ["out", f.outputs]]) {
    list.forEach((p, i) => {
      if (!normType(p.type).split(" | ").every((t) => /^[a-z0-9_]+$/.test(t))) err(`${k}${i}.type`, `${k === "in" ? "Input" : "Output"} ${i + 1}: types use lowercase letters, numbers and _ (alternatives: fastq | fastq_long).`);
    });
  }
  if (f.conda && !/^[\w.:=<>!*,+\- ]+$/.test(f.conda)) err("bkConda", "The conda package list has characters that don't belong there.");
  if (f.container && !/^[\w.\/:@-]+$/.test(f.container)) err("bkContainer", "The container image name has characters that don't belong there.");
  if (!f.command.trim()) err("bkCommand", "Write the command the block runs.");
  if (f.command.includes('"""')) err("bkCommand", 'The command can\'t contain """.');
  // Every unescaped $ must be a Nextflow variable the block knows; shell variables need \$
  const known = new Set([...blockVars(f), ...BLOCK_ROOTS]);
  for (const m of f.command.matchAll(/(?<!\\)\$(?:\{\s*([A-Za-z_]\w*)|([A-Za-z_]\w*))?/g)) {
    const name = m[1] || m[2];
    if (!name) { err("bkCommand", `"${f.command.slice(m.index, m.index + 3)}…": write \\$ for a shell $ (e.g. \\$1, \\$(date)).`); break; }
    if (!known.has(name)) { err("bkCommand", `\${${name}} isn't an input or setting of this block. For a shell variable write \\$${name}.`); break; }
  }
  return errs;
}

// main.nf, in the house style of the built-in channels
function blockMainNf(f) {
  const proc = (f.id || "my_block").toUpperCase().replace(/[^A-Z0-9_]/g, "_").replace(/^(?=\d)/, "P_");
  const id = idVar(f);
  const inputs = f.inputs.map((p, i) => {
    if (p.kind === "value") return `val ${p.name}`;
    const idName = i === 0 ? "sample_id" : `${p.name}_id`;
    return `tuple val(${idName}), path(${p.name})${p.kind === "indexed" ? `, path(${p.name}_index)` : ""}`;
  });
  const outDecl = f.outputs.map((p) => `tuple val(${id}), path("${p.pattern.trim()}")`);
  const width = Math.max(...outDecl.map((d) => d.length));
  const outputs = outDecl.map((d, i) => `${d.padEnd(width)}, emit: ${f.outputs[i].name}`);
  // Bash as written, except: backslashes are doubled for Groovy (an escaped \$ stays as it is)
  const command = f.command.replace(/\r/g, "").replace(/\\(?!\$)/g, "\\\\").replace(/\s+$/, "");
  const stub = [];
  for (const p of f.outputs) {
    const file = p.pattern.trim().replace(/\*/g, "stub").replace(/\?/g, "x");
    const dir = file.includes("/") ? file.slice(0, file.lastIndexOf("/")) : "";
    if (p.kind === "folder") stub.push(`mkdir -p "${file}"`);
    else { if (dir) stub.push(`mkdir -p "${dir}"`); stub.push(`touch "${file}"`); }
  }
  const first = (f.summary || "").split(/(?<=\.)\s/)[0].trim();
  const lines = [
    `// ${f.label.trim() || "My block"}${first ? `: ${first}` : ""}`,
    "// Made with PipeBuilder's New block form (block.json). Edit it from the Channels tab, or edit this file by hand.",
    `process ${proc} {`,
    `    tag "\${${id}}"`,
    `    label '${f.resources}'`,
    ...(f.conda.trim() ? [`    conda '${f.conda.trim()}'`] : []),
    ...(f.container.trim() ? [`    container '${f.container.trim()}'`] : []),
    "",
    "    input:",
    ...inputs.map((l) => `    ${l}`),
    "",
    "    output:",
    ...outputs.map((l) => `    ${l}`),
    "",
    "    script:",
    "    def args = task.ext.args ?: ''",
    '    """',
    ...command.split("\n").map((l) => (l.trim() ? `    ${l}` : "")),
    '    """',
    "",
    "    stub:",
    '    """',
    ...stub.map((l) => `    ${l}`),
    '    """',
    "}",
    "",
  ];
  return lines.join("\n");
}

// description.md: the format the app reads for ports and docs
function blockDescription(f) {
  const item = (p, fallback) => `- \`${p.name}\` (${normType(p.type)}): ${(p.text || "").trim() || fallback}`;
  const inputs = f.inputs.map((p, i) => item(p, p.kind === "value" ? "A value." :
    `tuple(${i === 0 ? "sample" : "id"}, file${p.kind === "indexed" ? ", index" : ""}).`));
  const outputs = f.outputs.map((p) => item(p, `tuple(${f.inputs[0]?.kind === "value" ? f.inputs[0].name : "sample"}, \`${p.pattern.trim()}\`).`));
  const params = f.params.filter((p) => p.name.trim()).map((p) => `- \`${p.name.trim().replace(/`/g, "")}\` (option): ${(p.text || "").trim()}`);
  return [
    `# ${f.label.trim() || "My block"}`,
    "",
    ...((f.summary || "").trim() ? [f.summary.trim()] : []),
    ...(f.homepage.trim() ? [`Homepage: ${f.homepage.trim()}`] : []),
    "",
    "## Input",
    ...inputs,
    "",
    "## Output",
    ...outputs,
    "",
    "## Parameters",
    ...params,
    "- `ext.args` (string): Extra options, set in nextflow.config or by editing this block's script.",
    "",
  ].join("\n");
}

// One editable row of the Inputs / Outputs / Options lists
function blockRow(listName, item, index) {
  const row = document.createElement("div");
  row.className = "bk-row";
  const key = { inputs: "in", outputs: "out", params: "par" }[listName];
  const input = (prop, cls, placeholder, opts = {}) => {
    const el = document.createElement("input");
    el.type = "text";
    el.className = cls;
    el.placeholder = placeholder;
    el.value = item[prop] || "";
    el.spellcheck = false;
    el.dataset.field = `${key}${index}.${prop}`;
    if (opts.list) el.setAttribute("list", opts.list);
    el.title = opts.title || "";
    el.addEventListener("input", () => { item[prop] = el.value; updateBlockPreview(); });
    row.appendChild(el);
    return el;
  };
  const select = (prop, choices, cls) => {
    const el = document.createElement("select");
    el.className = cls;
    for (const [v, label] of Object.entries(choices)) el.add(new Option(label, v));
    el.value = item[prop];
    el.addEventListener("change", () => { item[prop] = el.value; renderBlockRows(); updateBlockPreview(); });
    row.appendChild(el);
    return el;
  };
  if (listName === "params") {
    input("name", "w-name", "--option", { title: "The option as you'd type it, e.g. --min-length" });
    input("text", "", "What it does (default: …)");
  } else if (listName === "inputs") {
    input("name", "w-name", "name", { title: "The port's name; ${name} in the command is the staged file" });
    select("kind", PORT_KINDS, "w-kind").title = "File: tuple(id, file). File + index: tuple(id, file, index), e.g. BAM + BAI. Value: a plain value, e.g. an accession.";
    input("type", "w-type", "type (e.g. bam)", { list: "bkTypeList", title: "Only outputs with a matching type can connect. any matches everything; alternatives: fastq | fastq_long" });
    input("text", "", "Description (optional)");
  } else {
    input("name", "w-name", "name", { title: "The output's name (emit:)" });
    select("kind", { file: "File(s)", folder: "Folder" }, "w-kind");
    input("type", "w-type", "type (e.g. bam)", { list: "bkTypeList", title: "The data type, so it connects to inputs of the same type" });
    input("pattern", "w-pattern", "${sample_id}.bam", { title: "File name or pattern the command writes. Use ${sample_id} for the sample name, * for anything." });
    input("text", "", "Description (optional)");
  }
  const rm = document.createElement("button");
  rm.className = "bk-remove";
  rm.textContent = "×";
  rm.title = "Remove";
  rm.addEventListener("click", () => { bk.form[listName].splice(index, 1); renderBlockRows(); updateBlockPreview(); });
  row.appendChild(rm);
  return row;
}

function renderBlockRows() {
  for (const [listName, el] of [["inputs", "bkInputs"], ["outputs", "bkOutputs"], ["params", "bkParams"]]) {
    $(el).replaceChildren(...bk.form[listName].map((item, i) => blockRow(listName, item, i)));
  }
  renderBlockVars();
}

// Buttons that insert a variable into the command (redrawn as inputs are renamed)
let shownVars = "";
function renderBlockVars() {
  const names = [...blockVars(bk.form), "task.cpus", "args"].filter((v) => /^[A-Za-z_][\w.]*$/.test(v));
  if (names.join() === shownVars) return;
  shownVars = names.join();
  const vars = $("bkVars");
  vars.replaceChildren();
  for (const v of names) {
    const b = document.createElement("button");
    b.textContent = `\${${v}}`;
    b.title = v === "args" ? "Extra options from ext.args" : v === "task.cpus" ? "Number of CPUs for this task" : "Insert into the command";
    b.addEventListener("click", () => {
      const ta = $("bkCommand");
      const s = ta.selectionStart, e = ta.selectionEnd;
      ta.setRangeText(`\${${v}}`, s, e, "end");
      ta.focus();
      bk.form.command = ta.value;
      updateBlockPreview();
    });
    vars.appendChild(b);
  }
}

function readBlockFields() {
  const f = bk.form;
  f.label = $("bkLabel").value;
  if (!bk.editing) f.id = blockSlug(f.label);
  f.category = $("bkCategory").value;
  f.summary = $("bkSummary").value;
  f.homepage = $("bkHomepage").value;
  f.conda = $("bkConda").value;
  f.container = $("bkContainer").value;
  f.resources = $("bkResources").value;
  f.command = $("bkCommand").value;
}

function updateBlockPreview() {
  readBlockFields();
  const f = bk.form;
  $("bkId").textContent = f.id
    ? `Saved as blocks/${f.category}/${f.id}/ in the project${bk.editing ? " (the id stays the same when you rename it)" : ""}`
    : "";
  $("bkPreview").textContent = bk.previewFile === "main.nf" ? blockMainNf(f) : blockDescription(f);
  renderBlockVars();
  // Clear the red outlines once a field is fixed
  const bad = new Set(checkBlockForm(f).map((e) => e.field));
  bk.modal.querySelectorAll(".bad").forEach((el) => {
    if (!bad.has(el.id) && !bad.has(el.dataset.field)) el.classList.remove("bad");
  });
}

// prefill: form fields to start from (e.g. read from a script in bin/); they replace the block's own
function openBlockDialog(type = null, prefill = null) {
  if (DEMO) { showLocked(prefill ? "Turning a script into a block" : "Making your own blocks"); return; }
  if (!currentProject) { flashStatus("Open or create a project first: new blocks are saved in the project folder.", true); return; }
  if (type && !type.form?.form) {
    flashStatus(`${type.label} has no block.json (it was made by hand): edit its files in blocks/ instead.`, true);
    return;
  }
  bk.editing = type;
  bk.form = type ? { ...emptyBlockForm(), ...JSON.parse(JSON.stringify(type.form.form)), id: type.name } : emptyBlockForm();
  if (prefill) Object.assign(bk.form, JSON.parse(JSON.stringify(prefill)), type ? { id: type.name } : {});
  shownVars = "";
  $("bkTitle").textContent = type ? `Edit block · ${type.label}` : "New block";
  const cats = [...new Set([...CATEGORIES.map((c) => c.category), ...PROJECT_TYPES.map((t) => t.category), bk.form.category])];
  $("bkCategory").replaceChildren(...cats.sort().map((c) => new Option(prettyCategory(c), c)));
  $("bkCategory").value = bk.form.category;
  $("bkLabel").value = bk.form.label;
  $("bkSummary").value = bk.form.summary;
  $("bkHomepage").value = bk.form.homepage;
  $("bkConda").value = bk.form.conda;
  $("bkContainer").value = bk.form.container;
  $("bkResources").value = bk.form.resources;
  $("bkCommand").value = bk.form.command;
  $("bkTypeList").replaceChildren(...[...knownTypes(), "any", "value"].map((t) => new Option(t)));
  $("bkError").textContent = "";
  $("bkError").classList.remove("info");
  $("bkDelete").hidden = !type;
  bk.modal.querySelectorAll(".bad").forEach((el) => el.classList.remove("bad"));
  renderBlockRows();
  updateBlockPreview();
  bk.modal.hidden = false;
  $("bkLabel").focus();
}
const closeBlockDialog = () => { bk.modal.hidden = true; bk.editing = null; };

async function saveBlockDialog() {
  readBlockFields();
  const f = bk.form;
  const errs = checkBlockForm(f);
  bk.modal.querySelectorAll(".bad").forEach((el) => el.classList.remove("bad"));
  for (const e of errs) {
    ($(e.field) || bk.modal.querySelector(`[data-field="${e.field}"]`))?.classList.add("bad");
  }
  if (errs.length) { $("bkError").classList.remove("info"); $("bkError").textContent = [...new Set(errs.map((e) => e.message))].join("\n"); return; }
  const mainNf = blockMainNf(f);
  const old = bk.editing;
  // main.nf edited by hand since it was made with the form: saving from the form replaces those edits
  if (old && old.form?.generated && old.script !== old.form.generated &&
      !window.confirm(`${old.dir}/main.nf was changed by hand since it was made with this form.\n\nSaving replaces it with the version from the form. Continue?`)) return;
  $("bkSave").disabled = true;
  const res = await api.saveProjectBlock({
    category: f.category,
    name: f.id,
    previous: old ? { category: old.category, name: old.name } : null,
    files: {
      "main.nf": mainNf,
      "description.md": blockDescription(f),
      "block.json": JSON.stringify({ app: "PipeBuilder", version: 1, form: f, generated: mainNf }, null, 2) + "\n",
    },
  });
  $("bkSave").disabled = false;
  if (!res.ok) { $("bkError").textContent = res.error; return; }
  const oldScript = old?.script;
  closeBlockDialog();
  await loadProjectBlocks();
  // Blocks already on the grid follow the new definition (unless their own script was edited)
  const t = TYPE_INDEX.get(`project:${f.id}`);
  let updated = 0;
  for (const b of blocks.filter((x) => x.type === t?.id)) {
    if (b.script === oldScript) b.script = t.script;
    updated++;
  }
  for (let i = connections.length - 1; i >= 0; i--) {
    const c = connections[i];
    if ((c.from.type === t?.id && c.out >= t.outputs.length) || (c.to.type === t?.id && c.in >= t.inputs.length)) connections.splice(i, 1);
  }
  updateSelectionPanel();
  draw();
  refreshExplorer();
  flashStatus(`Saved ${f.label.trim()} to ${res.dir}/${updated ? ` · updated ${updated} block${updated === 1 ? "" : "s"} on the grid` : ". Drag it from the Channels tab onto the grid."}`);
}

async function deleteBlockDialog() {
  const t = bk.editing;
  if (!t) return;
  const onGrid = blocks.filter((b) => b.type === t.id);
  const msg = `Delete the block "${t.label}"?\n\nIts folder (${t.dir}/) goes to the Recycle Bin, where you can restore it.` +
    (onGrid.length ? `\n\n${onGrid.length} block${onGrid.length === 1 ? "" : "s"} on the grid use${onGrid.length === 1 ? "s" : ""} it and will be removed.` : "");
  if (!window.confirm(msg)) return;
  const res = await api.deleteProjectBlock({ category: t.category, name: t.name });
  if (!res.ok) { $("bkError").textContent = res.error; return; }
  onGrid.forEach((b) => removeItem(b));
  closeBlockDialog();
  await loadProjectBlocks();
  draw();
  refreshExplorer();
  flashStatus(`Deleted ${t.label} (moved to the Recycle Bin).`);
}

// Fill in the conda package, container (and homepage / summary if empty) from Bioconda
async function lookupBlockSoftware() {
  readBlockFields();
  const spec = bk.form.conda.trim().split(/\s+/)[0] || blockSlug(bk.form.label).replace(/_/g, "-");
  if (!spec) { $("bkError").textContent = "Type a package name (e.g. samtools) in Conda package(s) first."; return; }
  const btn = $("bkLookup");
  btn.disabled = true; btn.textContent = "Searching…";
  const res = await api.lookupSoftware(spec);
  btn.disabled = false; btn.textContent = "Find latest";
  if (!res.ok) { $("bkError").textContent = res.error; return; }
  $("bkError").textContent = res.container ? "" : `Found ${res.conda}, but no BioContainers image for it: leave the container empty or fill it in yourself.`;
  const rest = bk.form.conda.trim().split(/\s+/).slice(1); // keep any extra packages
  $("bkConda").value = [res.conda, ...rest].join(" ");
  if (res.container && !rest.length) $("bkContainer").value = res.container;
  if (!$("bkHomepage").value.trim() && res.homepage) $("bkHomepage").value = res.homepage;
  if (!$("bkSummary").value.trim() && res.summary) $("bkSummary").value = res.summary;
  updateBlockPreview();
}

$("newBlock").addEventListener("click", () => openBlockDialog());
$("bkCancel").addEventListener("click", closeBlockDialog);
$("bkSave").addEventListener("click", saveBlockDialog);
$("bkDelete").addEventListener("click", deleteBlockDialog);
$("bkLookup").addEventListener("click", lookupBlockSoftware);
$("bkAddInput").addEventListener("click", () => { bk.form.inputs.push({ name: "", kind: "file", type: "", text: "" }); renderBlockRows(); updateBlockPreview(); });
$("bkAddOutput").addEventListener("click", () => { bk.form.outputs.push({ name: "", kind: "file", type: "", pattern: "", text: "" }); renderBlockRows(); updateBlockPreview(); });
$("bkAddParam").addEventListener("click", () => { bk.form.params.push({ name: "", text: "" }); renderBlockRows(); updateBlockPreview(); });
for (const id of ["bkLabel", "bkSummary", "bkHomepage", "bkConda", "bkContainer", "bkCommand"]) $(id).addEventListener("input", updateBlockPreview);
for (const id of ["bkCategory", "bkResources"]) $(id).addEventListener("change", updateBlockPreview);
document.querySelectorAll(".bk-preview-tabs button").forEach((b) => b.addEventListener("click", () => {
  bk.previewFile = b.dataset.file;
  document.querySelectorAll(".bk-preview-tabs button").forEach((x) => x.classList.toggle("active", x === b));
  updateBlockPreview();
}));
bk.modal.addEventListener("mousedown", (e) => { if (e.target === bk.modal) closeBlockDialog(); });

// ---------- Stub runs in Docker ----------
// The grid is turned into a Nextflow project (main.process calls in dependency order, each block's own
// script as a module) and run with `nextflow run -stub` in the official Nextflow container.
const runStatus = new Map(); // block id -> "running" | "completed" | "failed" | "error"
let running = false;
let lastRun = null;          // { dir, mainNf }
const outputLog = $("outputLog");

function showOutput(show = true) {
  if (show) showPanel("output");
  else hidePanel();
}

// ---------- Bottom panel (Output / Terminal) ----------
const panelEl = $("outputPanel");
const PANEL_MIN = 90;
let panelHeight = (() => { try { return +localStorage.getItem("panelHeight") || 230; } catch { return 230; } })();
function applyPanelHeight() {
  const max = Math.max(PANEL_MIN, panelEl.parentElement.getBoundingClientRect().height - 120);
  panelEl.style.height = `${Math.min(max, Math.max(PANEL_MIN, panelHeight))}px`;
}
function showPanel(which) {
  panelEl.hidden = false;
  panelEl.dataset.panel = which;
  panelEl.querySelectorAll(".panel-tab").forEach((t) => t.classList.toggle("active", t.dataset.panel === which));
  applyPanelHeight();
  if (currentView === "pipeline") resizeCanvas();
  if (which === "terminal") openTerminal();
}
function hidePanel() {
  panelEl.hidden = true;
  if (currentView === "pipeline") resizeCanvas();
}
function toggleTerminal() {
  if (!panelEl.hidden && panelEl.dataset.panel === "terminal") hidePanel();
  else showPanel("terminal");
}
panelEl.querySelectorAll(".panel-tab").forEach((t) => t.addEventListener("click", () => showPanel(t.dataset.panel)));
$("statusTerminal").addEventListener("click", toggleTerminal);

// Drag the panel's top edge to resize it (like VS Code)
$("panelResizer").addEventListener("mousedown", (e) => {
  e.preventDefault();
  const startY = e.clientY, startH = panelEl.getBoundingClientRect().height;
  const bar = e.currentTarget;
  bar.classList.add("dragging");
  document.body.style.cursor = "row-resize";
  const move = (ev) => {
    panelHeight = startH + (startY - ev.clientY);
    applyPanelHeight();
    if (currentView === "pipeline") resizeCanvas();
    fitTerminal();
  };
  const up = () => {
    bar.classList.remove("dragging");
    document.body.style.cursor = "";
    panelHeight = panelEl.getBoundingClientRect().height;
    try { localStorage.setItem("panelHeight", String(Math.round(panelHeight))); } catch {}
    window.removeEventListener("mousemove", move);
    window.removeEventListener("mouseup", up);
  };
  window.addEventListener("mousemove", move);
  window.addEventListener("mouseup", up);
});
window.addEventListener("resize", () => { if (!panelEl.hidden) applyPanelHeight(); });

// ---------- Terminal (PowerShell in the project folder; see terminal.js) ----------
// Several terminals can be open; one is shown at a time (switch with the list in the panel header).
// Each is { n, term, fit, el, id (its shell's id, null once the shell has ended), starting }.
const terms = [];
let activeTerm = null;
let runTermId = null; // the shell a remote run was typed into
let termCount = 0;
const termAvailable = () => !!(window.Terminal && api?.termStart);
const isRunTerminal = (t) => !!t?.id && t.id === runTermId && running && currentRun.remote;

function fitTerminal() {
  const t = activeTerm;
  if (!t || panelEl.hidden || panelEl.dataset.panel !== "terminal") return;
  try { t.fit.fit(); } catch { return; }
  if (t.id) api.termResize(t.id, t.term.cols, t.term.rows);
}
// The terminal list in the panel header: shown once there's more than one
function updateTermList() {
  const sel = $("termSelect");
  sel.hidden = terms.length < 2;
  sel.replaceChildren(...terms.map((t) => {
    const o = document.createElement("option");
    o.value = t.n;
    o.textContent = `${t.n}: PowerShell${isRunTerminal(t) ? " · running pipeline" : !t.id && !t.starting ? " · ended" : ""}`;
    o.selected = t === activeTerm;
    return o;
  }));
}
function createTerminal() {
  const t = { n: ++termCount, id: null, starting: false };
  t.el = Object.assign(document.createElement("div"), { className: "terminal-pane" });
  $("terminalHost").append(t.el);
  t.term = new Terminal({
    fontFamily: 'Consolas, "Cascadia Code", monospace',
    fontSize: 13,
    cursorBlink: true,
    scrollback: 5000,
    theme: { background: "#1e1e1e", foreground: "#cccccc", cursor: "#cccccc", selectionBackground: "#264f78" },
  });
  t.fit = new FitAddon.FitAddon();
  t.term.loadAddon(t.fit);
  t.term.open(t.el);
  // Ctrl+C copies when text is selected (otherwise it interrupts, as usual); Ctrl+V pastes
  t.term.attachCustomKeyEventHandler((e) => {
    if (e.type !== "keydown") return true;
    if (e.ctrlKey && !e.shiftKey && e.key.toLowerCase() === "c" && t.term.hasSelection()) {
      navigator.clipboard.writeText(t.term.getSelection()).catch(() => {});
      t.term.clearSelection();
      return false;
    }
    if (e.ctrlKey && e.key.toLowerCase() === "v") return false; // the browser's paste event delivers it
    if (e.ctrlKey && e.key === "`") return false;
    return true;
  });
  t.term.onData((data) => {
    if (!t.id) return;
    api.termWrite(t.id, data);
    // Ctrl+C typed in the terminal that's running the pipeline stops that run
    if (data.includes("\x03") && isRunTerminal(t)) api.stopRun({ fromTerminal: true });
  });
  terms.push(t);
  return t;
}
function selectTerminal(t) {
  activeTerm = t;
  for (const x of terms) x.el.hidden = x !== t;
  updateTermList();
  requestAnimationFrame(() => { fitTerminal(); t.term.focus(); });
}
async function startShell(t) {
  if (t.id || t.starting) return;
  t.starting = true;
  fitTerminal();
  const res = await api.termStart({ cols: t.term.cols, rows: t.term.rows });
  t.starting = false;
  if (!res.ok) { t.term.writeln(`\x1b[31m${res.error}\x1b[0m`); updateTermList(); return; }
  t.id = res.id;
  updateTermList();
  if (t === activeTerm) fitTerminal();
}
// Show the terminal (starting one if there's none); another: true opens an extra one next to the others
let termObserved = false;
async function openTerminal({ another = false } = {}) {
  if (!termAvailable()) {
    $("terminalHost").replaceChildren(Object.assign(document.createElement("div"), { className: "terminal-message", textContent: "The terminal isn't available in this build." }));
    return;
  }
  if (!termObserved) { new ResizeObserver(() => fitTerminal()).observe($("terminalHost")); termObserved = true; }
  selectTerminal(another || !activeTerm ? createTerminal() : activeTerm);
  await startShell(activeTerm);
}
api?.onTermData?.(({ id, data }) => { terms.find((t) => t.id === id)?.term.write(data); });
api?.onTermExit?.(({ id, code }) => {
  const t = terms.find((x) => x.id === id);
  if (!t) return;
  t.id = null;
  t.term.writeln(`\r\n\x1b[90m[The terminal process ended${code ? ` with exit code ${code}` : ""}. Click 🗑 to close it, or "＋ New terminal" for another.]\x1b[0m`);
  updateTermList();
});
// Close the shown terminal. The one running the pipeline asks first: closing it ends its ssh session,
// which stops nextflow on the host.
async function closeActiveTerminal() {
  const t = activeTerm;
  if (!t) { hidePanel(); return; }
  if (isRunTerminal(t) && !window.confirm(
    "This terminal is running the pipeline.\n\nClosing it ends its ssh session, which stops the run on the host. " +
    "To check on the run, use \"＋ New terminal\" instead: the run keeps going in this one.\n\nClose it and stop the run?")) return;
  if (t.id) await api.termKill(t.id);
  t.id = null;
  t.term.dispose();
  t.el.remove();
  terms.splice(terms.indexOf(t), 1);
  activeTerm = null;
  if (terms.length) selectTerminal(terms[terms.length - 1]);
  else { updateTermList(); hidePanel(); }
}
// ---------- SSH button: one saved login line, typed into the terminal with one click ----------
const sshStore = {
  get command() { try { return localStorage.getItem("sshCommand") || ""; } catch { return ""; } },
  set command(v) { try { localStorage.setItem("sshCommand", v); } catch {} },
  get newTerm() { try { return localStorage.getItem("sshNewTerm") === "1"; } catch { return false; } },
  set newTerm(v) { try { localStorage.setItem("sshNewTerm", v ? "1" : "0"); } catch {} },
};
function updateSshButton() {
  const cmd = sshStore.command;
  $("termSsh").title = cmd ? `Run in the terminal: ${cmd}` : "Set up your ssh login first (✎)";
}
function openSshEditor() {
  $("sshCommand").value = sshStore.command;
  $("sshNewTerm").checked = sshStore.newTerm;
  $("sshCommand").classList.remove("bad");
  $("sshEditor").hidden = false;
  $("sshCommand").focus();
  $("sshCommand").select();
}
const closeSshEditor = () => { $("sshEditor").hidden = true; };
function saveSshEditor() {
  const cmd = $("sshCommand").value.trim();
  if (/[\r\n]/.test(cmd)) { $("sshCommand").classList.add("bad"); return false; }
  sshStore.command = cmd;
  sshStore.newTerm = $("sshNewTerm").checked;
  updateSshButton();
  closeSshEditor();
  return true;
}
async function runSsh() {
  const cmd = sshStore.command;
  if (!cmd) { openSshEditor(); return; }
  // A new terminal if asked for, if the shown one has ended, or if it's the one a remote run is using
  const old = activeTerm;
  const fresh = !!old && (sshStore.newTerm || (!old.id && !old.starting) || isRunTerminal(old));
  if (panelEl.hidden || panelEl.dataset.panel !== "terminal") {
    panelEl.hidden = false;
    panelEl.dataset.panel = "terminal";
    panelEl.querySelectorAll(".panel-tab").forEach((x) => x.classList.toggle("active", x.dataset.panel === "terminal"));
    applyPanelHeight();
    if (currentView === "pipeline") resizeCanvas();
  }
  await openTerminal({ another: fresh });
  const t = activeTerm;
  // Wait for a shell that's still starting
  for (let i = 0; t && !t.id && t.starting && i < 100; i++) await new Promise((r) => setTimeout(r, 100));
  if (!t?.id) { flashStatus("The terminal didn't start, so the ssh command wasn't run.", true); return; }
  api.termWrite(t.id, cmd + "\r");
  t.term.focus();
}
$("termSsh").addEventListener("click", runSsh);
$("termSshEdit").addEventListener("click", () => ($("sshEditor").hidden ? openSshEditor() : closeSshEditor()));
$("sshSave").addEventListener("click", saveSshEditor);
$("sshSaveRun").addEventListener("click", () => { if (saveSshEditor()) runSsh(); });
$("sshCancel").addEventListener("click", closeSshEditor);
$("sshCommand").addEventListener("input", () => $("sshCommand").classList.remove("bad"));
$("sshEditor").addEventListener("keydown", (e) => {
  e.stopPropagation(); // keep app shortcuts out of the box
  if (e.key === "Escape") { e.preventDefault(); closeSshEditor(); }
  if (e.key === "Enter" && e.target.tagName === "INPUT" && e.target.type === "text") { e.preventDefault(); saveSshEditor(); }
});
document.addEventListener("mousedown", (e) => {
  if (!$("sshEditor").hidden && !e.target.closest(".ssh-group")) closeSshEditor();
});
updateSshButton();

// ---------- Load env button: chosen modules, then one conda environment, typed into the terminal ----------
// Saved as { modules: [{ name, on }], condas: [name], conda: index of the chosen environment or -1 }
const envStore = {
  load() {
    try {
      const v = JSON.parse(localStorage.getItem("envSetup") || "null");
      if (v && Array.isArray(v.modules) && Array.isArray(v.condas)) return v;
    } catch {}
    return { modules: [], condas: [], conda: -1 };
  },
  save(v) { try { localStorage.setItem("envSetup", JSON.stringify(v)); } catch {} },
};
// The line typed into the terminal: bare module names are grouped into one "module load"; lines with
// spaces run as written, in their place; the conda environment comes last.
function envCommand(v) {
  const steps = [];
  let names = [];
  const flush = () => { if (names.length) steps.push(`module load ${names.join(" ")}`); names = []; };
  for (const m of v.modules) {
    const line = (m.name || "").trim();
    if (!m.on || !line) continue;
    if (/\s/.test(line)) { flush(); steps.push(line); } else names.push(line);
  }
  flush();
  const env = (v.condas[v.conda] || "").trim();
  if (env) steps.push(/\s/.test(env) ? env : `conda activate ${env}`);
  return steps.join("; ");
}
function updateEnvButton() {
  const cmd = envCommand(envStore.load());
  $("termEnv").title = cmd ? `Run in the terminal: ${cmd}` : "Choose modules and a conda environment first (✎)";
}

let envDraft = null; // the settings being edited
function renderEnvEditor() {
  const v = envDraft;
  const row = (cls) => Object.assign(document.createElement("div"), { className: `env-row ${cls}` });
  const del = (onClick) => {
    const b = Object.assign(document.createElement("button"), { className: "env-del", textContent: "✕", title: "Remove" });
    b.addEventListener("click", () => { onClick(); renderEnvEditor(); });
    return b;
  };
  const text = (value, placeholder, onInput) => {
    const i = Object.assign(document.createElement("input"), { type: "text", value, placeholder, spellcheck: false });
    i.addEventListener("input", () => { onInput(i.value); updateEnvPreview(); });
    return i;
  };
  $("envModules").replaceChildren(...v.modules.map((m, i) => {
    const r = row("env-module");
    const cb = Object.assign(document.createElement("input"), { type: "checkbox", checked: m.on, title: "Load this one" });
    cb.addEventListener("change", () => { m.on = cb.checked; updateEnvPreview(); });
    const up = Object.assign(document.createElement("button"), { className: "env-del", textContent: "↑", title: "Load earlier", disabled: i === 0 });
    up.addEventListener("click", () => { [v.modules[i - 1], v.modules[i]] = [v.modules[i], v.modules[i - 1]]; renderEnvEditor(); });
    r.append(cb, text(m.name, "e.g. nextflow  or  samtools/1.21", (x) => { m.name = x; }), up, del(() => v.modules.splice(i, 1)));
    return r;
  }));
  if (!v.modules.length) $("envModules").append(Object.assign(document.createElement("div"), { className: "env-empty", textContent: "No modules yet." }));
  const none = row("env-conda");
  const noneRadio = Object.assign(document.createElement("input"), { type: "radio", name: "envConda", checked: v.conda < 0 });
  noneRadio.addEventListener("change", () => { v.conda = -1; updateEnvPreview(); });
  none.append(noneRadio, Object.assign(document.createElement("span"), { className: "env-none", textContent: "None" }));
  $("envCondas").replaceChildren(none, ...v.condas.map((name, i) => {
    const r = row("env-conda");
    const rb = Object.assign(document.createElement("input"), { type: "radio", name: "envConda", checked: v.conda === i, title: "Activate this one" });
    rb.addEventListener("change", () => { v.conda = i; updateEnvPreview(); });
    r.append(rb, text(name, "e.g. nextflow_latest", (x) => { v.condas[i] = x; }), del(() => {
      v.condas.splice(i, 1);
      if (v.conda === i) v.conda = -1; else if (v.conda > i) v.conda--;
    }));
    return r;
  }));
  updateEnvPreview();
}
function updateEnvPreview() {
  const cmd = envCommand(envDraft);
  $("envPreview").textContent = cmd ? `$ ${cmd}` : "Nothing selected to run.";
  $("envPreview").classList.toggle("empty", !cmd);
}
function openEnvEditor() {
  envDraft = structuredClone(envStore.load());
  if (!envDraft.modules.length) envDraft.modules.push({ name: "", on: true });
  renderEnvEditor();
  $("envEditor").hidden = false;
  $("envModules").querySelector('input[type="text"]')?.focus();
}
const closeEnvEditor = () => { $("envEditor").hidden = true; envDraft = null; };
function saveEnvEditor() {
  const v = envDraft;
  // Drop empty rows; keep the chosen environment pointing at the same name
  const chosen = v.condas[v.conda];
  const clean = {
    modules: v.modules.map((m) => ({ name: m.name.trim(), on: !!m.on })).filter((m) => m.name),
    condas: v.condas.map((c) => c.trim()).filter(Boolean),
  };
  clean.conda = chosen?.trim() ? clean.condas.indexOf(chosen.trim()) : -1;
  envStore.save(clean);
  updateEnvButton();
  closeEnvEditor();
}
async function runEnv() {
  const cmd = envCommand(envStore.load());
  if (!cmd) { openEnvEditor(); return; }
  if (isRunTerminal(activeTerm)) {
    flashStatus("This terminal is running the pipeline: switch to another terminal (or open a new one) to load modules there.", true);
    return;
  }
  // Modules belong in the shell you're working in (usually your ssh session), so it's always the shown terminal
  if (panelEl.hidden || panelEl.dataset.panel !== "terminal") showPanel("terminal");
  await openTerminal();
  const t = activeTerm;
  for (let i = 0; t && !t.id && t.starting && i < 100; i++) await new Promise((r) => setTimeout(r, 100));
  if (!t?.id) { flashStatus("The terminal didn't start, so nothing was loaded.", true); return; }
  api.termWrite(t.id, cmd + "\r");
  t.term.focus();
}
$("termEnv").addEventListener("click", runEnv);
$("termEnvEdit").addEventListener("click", () => ($("envEditor").hidden ? openEnvEditor() : closeEnvEditor()));
$("envAddModule").addEventListener("click", () => {
  envDraft.modules.push({ name: "", on: true });
  renderEnvEditor();
  [...$("envModules").querySelectorAll('input[type="text"]')].pop()?.focus();
});
$("envAddConda").addEventListener("click", () => {
  envDraft.condas.push("");
  envDraft.conda = envDraft.condas.length - 1; // a new environment is usually the one you want
  renderEnvEditor();
  [...$("envCondas").querySelectorAll('input[type="text"]')].pop()?.focus();
});
$("envSave").addEventListener("click", saveEnvEditor);
$("envSaveRun").addEventListener("click", () => { saveEnvEditor(); runEnv(); });
$("envCancel").addEventListener("click", closeEnvEditor);
$("envEditor").addEventListener("keydown", (e) => {
  e.stopPropagation();
  if (e.key === "Escape") { e.preventDefault(); closeEnvEditor(); }
  if (e.key === "Enter" && e.target.type === "text") { e.preventDefault(); saveEnvEditor(); }
});
document.addEventListener("mousedown", (e) => {
  if (!$("envEditor").hidden && !e.target.closest("#envEditor") && !e.target.closest("#termEnvEdit")) closeEnvEditor();
});
updateEnvButton();

$("termNew").addEventListener("click", () => openTerminal({ another: true }));
$("termKill").addEventListener("click", closeActiveTerminal);
$("termSelect").addEventListener("change", (e) => {
  const t = terms.find((x) => String(x.n) === e.target.value);
  if (t) selectTerminal(t);
});
function logLine(text, cls = "") {
  const span = document.createElement("span");
  if (cls) span.className = cls;
  span.textContent = text + "\n";
  outputLog.appendChild(span);
  while (outputLog.childNodes.length > 5000) outputLog.firstChild.remove();
  outputLog.scrollTop = outputLog.scrollHeight;
}
function setRunState(text, cls = "") {
  const el = $("runState");
  el.textContent = text;
  el.className = `run-state ${cls}`;
}
// Where runs go: "local" (Docker stub run), "remote-stub" or "remote-run" (a job on the SSH host)
let runTarget = (() => { try { return localStorage.getItem("runTarget") || "local"; } catch { return "local"; } })();
let currentRun = { label: "Stub run", remote: false }; // the run in progress / last run, for messages
let downloading = false; // a results download is going (see downloadResults)
const RUN_TITLES = {
  local: "Run the pipeline on the grid as a Nextflow stub run in Docker on this computer",
  "remote-stub": "Copy the project to the host you're logged in to in the Terminal and run a stub run (-stub) there",
  "remote-run": "Copy the project to the host you're logged in to in the Terminal and run Nextflow there",
  "remote-job": "Copy the project to the host you're logged in to in the Terminal and submit Nextflow as a batch job (qsub): it keeps running after you disconnect",
};
function updateRunButton() {
  $("runTarget").value = runTarget;
  $("runStub").textContent = running ? "Running…" : runTarget === "remote-run" ? "▶ Run" : runTarget === "remote-job" ? "▶ Submit job" : "▶ Stub run";
  $("runStub").title = RUN_TITLES[runTarget];
  $("dockerState").hidden = runTarget !== "local";
  $("runDownload").hidden = runTarget === "local";
  $("runDownload").disabled = downloading;
}
function setRunning(on) {
  running = on;
  $("runStub").disabled = on;
  $("runTarget").disabled = on;
  $("remoteSettingsBtn").disabled = on;
  $("runStop").hidden = !on;
  updateRunButton();
  updateTermList(); // marks (or unmarks) the terminal running the pipeline
}
$("runTarget").addEventListener("change", () => {
  runTarget = $("runTarget").value;
  try { localStorage.setItem("runTarget", runTarget); } catch {}
  updateRunButton();
});
updateRunButton();

async function refreshDocker() {
  const s = (await api?.dockerStatus()) || { running: false, error: "Not available" };
  const el = $("dockerState");
  el.classList.toggle("ok", s.running);
  el.classList.toggle("off", !s.running);
  el.querySelector(".docker-label").textContent = s.running ? "Docker" : "Docker off";
  el.title = s.running ? `Docker ${s.version} is running` : s.error;
  return s;
}

function showDockerNotice(status) {
  $("dockerNotice").hidden = status.running;
  $("dockerNoticeText").textContent = status.running ? "" : `${status.error} Stub runs use Docker to run Nextflow.`;
  $("startDocker").hidden = !status.installed;
}

// What the main process needs to build the Nextflow project
function graphForRun() {
  return {
    blocks: blocks.map((b) => ({
      id: b.id,
      type: b.type,
      title: blockTitle(b),
      script: b.script,
      // Custom blocks are generated from their settings instead of a script
      custom: isCustom(b) ? { op: blockType(b).op, ...b.props } : null,
      // Publish's free "+" input isn't sent: only connected channels are published
      inputs: (blockType(b).op === "publish" ? ins(b).slice(0, -1)
        : blockType(b).op === "mix" ? ins(b).slice(0, Math.max(2, mixCount(b))) : ins(b)).map((p) => p.name),
      outputs: blockType(b).outputs.map((p) => p.name),
      optional: (blockType(b).inputs || []).filter((p) => p.optional).map((p) => p.name),
    })),
    connections: connections.map((c) => ({
      from: c.from.id, out: blockType(c.from).outputs[c.out].name,
      to: c.to.id, in: ins(c.to)[c.in].name,
    })),
  };
}

async function startStubRun() {
  if (running) return;
  showOutput(true);
  outputLog.replaceChildren();
  $("runViewMain").hidden = true;
  $("runOpenFolder").hidden = true;
  if (!blocks.length) { setRunState("Nothing to run", "fail"); logLine("Add some blocks to the grid first.", "err"); return; }

  const isRemote = runTarget !== "local";
  const mode = runTarget === "remote-run" ? "run" : runTarget === "remote-job" ? "job" : "stub";
  currentRun = { label: mode === "run" ? "Run" : mode === "job" ? "Job" : "Stub run", remote: isRemote };

  // Use what's in the editor: save open project files with unsaved changes, then copy File block paths
  // changed in nextflow.config onto the grid (the run rewrites that section from the File blocks)
  const fileBlocks = blocks.filter((b) => isCustom(b) && blockType(b).op === "file");
  const pathsBefore = new Map(fileBlocks.map((b) => [b, b.props.path]));
  for (const entry of [...fileTabs.values()].filter(isFileDirty)) {
    if (await saveFile(entry)) logLine(`Saved ${entry.title} before running.`, "dim");
  }
  await pullConfigEdits();
  for (const b of fileBlocks.filter((x) => x.props.path !== pathsBefore.get(x))) {
    logLine(`Took the path for ${b.props.outName} from nextflow.config: its File block now uses ${b.props.path}`, "info");
  }

  showDockerNotice({ running: true });
  if (!isRemote) {
    setRunState("Checking Docker…", "busy");
    const docker = await refreshDocker();
    showDockerNotice(docker);
    if (!docker.running) { setRunState("Docker isn't running", "fail"); return; }
  }

  runStatus.clear();
  draw();
  setRunning(true);
  if (isRemote) {
    // The run is typed into the Terminal: show it, and start a shell there if there isn't one yet
    showPanel("terminal");
    if (!activeTerm?.id) {
      setRunning(false);
      setRunState("Log in to the host in the Terminal first", "fail");
      flashStatus("Log in to the host in the Terminal (e.g. ssh user@cluster.example.edu), load Nextflow, then press Run again", true);
      return;
    }
  }
  setRunState(isRemote ? "Checking the terminal…" : "Starting…", "busy");
  if (isRemote) runTermId = activeTerm.id;
  const res = isRemote ? await api.runInTerminal(graphForRun(), mode, runTermId) : await api.runStub(graphForRun());
  if (!res.ok) {
    setRunning(false);
    setRunState(res.needsProject ? "No project open" : res.needsNextflow ? "Load Nextflow in the Terminal first" : res.needsLogin || res.needsTerminal ? "Log in to the host in the Terminal first" : "Can't run yet", "fail");
    for (const e of res.errors) {
      logLine(`✕ ${e.message}`, "err");
      if (e.blockId) runStatus.set(e.blockId, "error");
    }
    if (res.needsProject) logLine(`Use File → New Project or File → Open Project, then click ${$("runStub").textContent} again.`, "info");
    if (isRemote) {
      flashStatus(res.errors[0]?.message || "Couldn't start the run", true);
      if (!res.needsLogin && !res.needsTerminal && !res.needsNextflow) showPanel("output");
    }
    draw();
    return;
  }
  lastRun = res;
  $("runViewMain").hidden = false;
  $("runOpenFolder").hidden = false;
  logLine(`Project folder: ${res.dir}`, "dim");
  logLine(`Wrote main.nf and modules/ from the grid${mode === "stub" ? " (stub settings are in .pipebuilder/)" : ""}.`, "dim");
  for (const w of res.warnings || []) logLine(`⚠ ${w}`, "err");
  for (const n of res.notes || []) logLine(`ℹ ${n}`, "info");
  if (res.mode === "job") {
    // Queued: the job runs on its own, so PipeBuilder isn't running anything any more
    setRunning(false);
    logLine(`✓ Submitted job ${res.jobId} on the host: nextflow run main.nf${res.profile ? ` -profile ${res.profile}` : ""} in ${res.remoteDir}`, "ok");
    logLine("It keeps running after you close the Terminal or PipeBuilder. In a terminal on the host:", "dim");
    logLine(`  qstat -u $USER                    where it is (qw = waiting, r = running)`, "dim");
    logLine(`  tail -f ${res.jobLog}   Nextflow's output so far (Ctrl+C stops following, not the job)`, "dim");
    logLine(`  qdel ${res.jobId}                       cancel it`, "dim");
    logLine("Results are written to results/ in that folder. Blocks on the grid don't change colour for jobs.", "dim");
    setRunState(`✓ Job ${res.jobId} submitted`, "ok");
    draw();
  } else if (res.terminal) {
    logLine(`Running in the Terminal: nextflow run main.nf${mode === "stub" ? " -stub" : res.profile ? ` -profile ${res.profile}` : ""} in ${res.remoteDir} on the host`, "info");
    logLine("Its output is in the Terminal tab. ■ Stop sends Ctrl+C there.", "dim");
    setRunState("Running in the Terminal…", "busy");
  } else {
    logLine(`Running: nextflow run main.nf -stub   (in ${res.image}; the first run downloads this image)`, "info");
    setRunState("Running…", "busy");
  }
  refreshExplorer();
}

// ---------- Remote run settings dialog (folder on the host, profile) ----------
const rm = {
  modal: $("remoteModal"), dir: $("rmDir"), profile: $("rmProfile"), result: $("rmTestResult"),
  jobProject: $("rmJobProject"), jobTime: $("rmJobTime"), jobSetup: $("rmJobSetup"),
};
const isRemoteDialogOpen = () => !rm.modal.hidden;
async function openRemoteSettings() {
  if (!currentProject) { flashStatus("Open a project first: remote settings are saved in the project", true); return; }
  const { settings: s, defaultDir } = await api.getRemoteSettings();
  rm.dir.value = s.dir;
  rm.dir.placeholder = defaultDir;
  rm.profile.value = s.profile;
  rm.jobProject.value = s.jobProject || "";
  rm.jobTime.value = s.jobTime || "";
  rm.jobSetup.value = s.jobSetup || "";
  rm.result.textContent = "";
  rm.result.className = "rm-test";
  rm.modal.hidden = false;
  rm.dir.focus();
}
const closeRemoteSettings = () => { rm.modal.hidden = true; };
$("remoteSettingsBtn").addEventListener("click", openRemoteSettings);
$("rmCancel").addEventListener("click", closeRemoteSettings);
rm.modal.addEventListener("mousedown", (e) => { if (e.target === rm.modal) closeRemoteSettings(); });
rm.modal.addEventListener("keydown", (e) => {
  if (e.key === "Escape") { e.stopPropagation(); closeRemoteSettings(); }
  if (e.key === "Enter" && e.target.tagName === "INPUT") $("rmSave").click();
});
$("rmSave").addEventListener("click", async () => {
  if (rm.jobTime.value.trim() && !/^\d+(:\d{1,2}){0,2}$/.test(rm.jobTime.value.trim())) {
    rm.result.textContent = "Time limit: use hours:minutes:seconds, e.g. 24:00:00.";
    rm.result.className = "rm-test fail";
    return;
  }
  const r = await api.saveRemoteSettings({
    dir: rm.dir.value, profile: rm.profile.value,
    jobProject: rm.jobProject.value, jobTime: rm.jobTime.value, jobSetup: rm.jobSetup.value,
  });
  if (!r.ok) { rm.result.textContent = r.error; rm.result.className = "rm-test fail"; return; }
  closeRemoteSettings();
  flashStatus("Remote run settings saved");
});

// Show the files a run wrote (main.nf, modules/) in the Explorer
async function refreshExplorer() {
  const project = await api.refreshProject();
  if (!project) return;
  redrawTree(project);
  // Re-read open project file tabs next time they're opened (tabs with unsaved edits stay open)
  [...tabsEl.querySelectorAll('.tab[data-key^="file:project:"]')]
    .filter((t) => !isFileDirty(fileTabs.get(t.dataset.key))).forEach(closeTab);
}

api?.onRunEvent((ev) => {
  if (ev.type === "line") {
    const err = ev.stream === "stderr" && /error|fail|exception/i.test(ev.line) || /^ERROR/.test(ev.line);
    logLine(ev.line, err ? "err" : ev.stream === "info" ? "info" : /Submitted process/.test(ev.line) ? "dim" : "");
    if (/Cannot find script file/.test(ev.line) && !currentRun.remote) {
      logLine("→ Docker started, but it can't see the files PipeBuilder wrote to the run folder.", "err");
      logLine("  Open a project (File → Open Project) so runs are written inside it, or check Docker Desktop →", "err");
      logLine("  Settings → Resources → File sharing includes the drive the run folder is on.", "err");
    }
  } else if (ev.type === "task") {
    if (ev.blockId) runStatus.set(ev.blockId, ev.status);
    draw();
  } else if (ev.type === "done") {
    setRunning(false);
    // Source blocks (samplesheet, accession) are workflows, not processes, so they never report a task.
    if (ev.code === 0) for (const b of blocks) if (!runStatus.has(b.id)) runStatus.set(b.id, "completed");
    const failed = [...runStatus.values()].filter((s) => s === "failed").length;
    const passed = [...runStatus.values()].filter((s) => s === "completed").length;
    const label = currentRun.label;
    if (ev.code === 0) {
      setRunState(`✓ ${label} passed · ${passed} block${passed === 1 ? "" : "s"}`, "ok");
      logLine(`✓ ${label} finished: ${passed} blocks passed.`, "ok");
    } else if (ev.code === 130 && currentRun.remote) {
      setRunState(`■ ${label} stopped`, "fail");
      logLine(`■ ${label} stopped.`, "err");
    } else {
      setRunState(`✕ ${label} failed${failed ? ` · ${failed} block${failed === 1 ? "" : "s"} failed` : ""}`, "fail");
      logLine(`✕ ${label} failed (exit code ${ev.code}). See the messages above.`, "err");
    }
    draw();
  }
});

$("runStub").addEventListener("click", startStubRun);
$("runStop").addEventListener("click", () => { api.stopRun(); logLine("Stopping…", "dim"); });

// ---------- Download results from the host ----------
// Finds the run folder through a terminal logged in to the host, then downloads results/ and the logs over
// their own ssh connection in a new terminal tab (where the host can ask for the password / Duo).
const termText = (t) => { const b = t.term.buffer.active; let s = ""; for (let i = 0; i < b.length; i++) s += b.getLine(i).translateToString(true) + "\n"; return s; };
async function downloadResults() {
  if (downloading) return;
  if (!currentProject) { flashStatus("Open a project first", true); return; }
  if (!termAvailable()) { flashStatus("The terminal isn't available in this build", true); return; }
  const candidates = [...new Set([runTermId, activeTerm?.id, ...terms.map((t) => t.id)])]
    .filter((id) => id && !isRunTerminal(terms.find((t) => t.id === id)));
  showOutput(true);
  if (!candidates.length) {
    logLine("✕ Log in to the host in the Terminal first (e.g. ssh user@cluster.example.edu), then click ⬇ Download results again.", "err");
    return;
  }
  downloading = true;
  updateRunButton();
  try {
    setRunState("Finding the run folder on the host and listing local files…", "busy");
    const where = await api.remoteDownloadInfo(candidates);
    if (!where.ok) { setRunState("Download failed", "fail"); logLine(`✕ ${where.error}`, "err"); return; }
    logLine(`Downloading results/ and logs from ${where.user}@${where.host}:${where.dir}${where.hasResults ? "" : " (no results/ there yet: just the logs)"}`, "info");
    logLine("It runs in a new Terminal tab: approve the login there (password / Duo) if the host asks.", "dim");
    setRunState("Downloading… (see the Terminal)", "busy");
    showPanel("terminal");
    await openTerminal({ another: true });
    const t = activeTerm;
    // Wait for PowerShell's prompt before typing the command
    for (let i = 0; i < 240 && t.id && !/PS [^\n]*>/.test(termText(t)); i++) await new Promise((r) => setTimeout(r, 250));
    if (!t.id) { setRunState("Download failed", "fail"); logLine("✕ Couldn't start a terminal for the download.", "err"); return; }
    const res = await api.remoteDownload(t.id, where);
    if (!res.ok) { setRunState("Download failed", "fail"); logLine(`✕ ${res.error}`, "err"); flashStatus(res.error, true); return; }
    const s = (n) => (n === 1 ? "" : "s");
    const parts = [];
    if (res.results) parts.push(`${res.results} new or changed file${s(res.results)} in results/`);
    if (res.logs.length) parts.push(`logs/ (${res.logs.join(", ")})`);
    const extra = [];
    if (res.unchanged) extra.push(`${res.unchanged} unchanged file${s(res.unchanged)} kept (same md5sum)`);
    if (res.removed) extra.push(`${res.removed} file${s(res.removed)} no longer on the host removed`);
    const summary = parts.length ? `Downloaded ${parts.join(" and ")}` : "Everything was already up to date: nothing new to download";
    setRunState("✓ Downloaded", "ok");
    logLine(`✓ ${summary}${extra.length ? `; ${extra.join(", ")}` : ""}.`, "ok");
    flashStatus(summary);
    refreshExplorer();
  } finally {
    downloading = false;
    updateRunButton();
  }
}
$("runDownload").addEventListener("click", downloadResults);
$("outputClose").addEventListener("click", () => showOutput(false));
$("runOpenFolder").addEventListener("click", () => api.openRunFolder());
$("runViewMain").addEventListener("click", () => {
  if (!lastRun) return;
  const key = "file:run:main.nf";
  fileTabs.set(key, { title: "main.nf (generated from the grid)", note: lastRun.dir, content: lastRun.mainNf, error: null });
  activateTab(findTab(key) || makeTab(key, "stub run · main.nf"));
});
$("dockerState").addEventListener("click", async () => { showOutput(true); showDockerNotice(await refreshDocker()); });
$("startDocker").addEventListener("click", async () => {
  const r = await api.startDocker();
  if (!r.ok) { logLine(r.error, "err"); return; }
  $("startDocker").disabled = true;
  $("dockerNoticeText").textContent = "Starting Docker Desktop… this can take a minute.";
  for (let i = 0; i < 60; i++) {
    await new Promise((res) => setTimeout(res, 3000));
    const s = await refreshDocker();
    if (s.running) {
      showDockerNotice(s);
      logLine(`Docker ${s.version} is running. Click ▶ Stub run.`, "ok");
      setRunState("Ready", "ok");
      break;
    }
  }
  $("startDocker").disabled = false;
});

// ---------- Saving and opening the grid ----------
// The grid is saved as pipebuilder.json in the open project (Save As can put it anywhere). Unfinished
// pipelines can be saved: nothing is checked. Opening a project reloads its saved pipeline.
let savePath = null;       // where the last save/open went
let savedSnapshot = "";    // the grid as last saved, to spot unsaved changes

function serializeGraph() {
  return {
    app: "PipeBuilder",
    version: 1,
    view: { x: view.x, y: view.y, scale: view.scale },
    blocks: blocks.map((b) => {
      const t = blockType(b);
      const o = { id: b.id, type: b.type, n: b.n, x: b.x, y: b.y };
      if (b.name) o.name = b.name;
      if (t.custom) {
        o.props = b.props;
        if (b.baseProps) o.baseProps = b.baseProps;
      } else if (b.script !== t.script) {
        o.script = b.script; // only edited scripts are stored; others follow the channel module
      }
      return o;
    }),
    connections: connections.map((c) => ({ from: c.from.id, out: c.out, to: c.to.id, in: c.in })),
  };
}
// The parts that count as changes (not the zoom or scroll position)
const snapshot = () => { const { blocks: b, connections: c } = serializeGraph(); return JSON.stringify({ b, c }); };
const isDirty = () => snapshot() !== savedSnapshot;

function updateDirty() {
  const dirty = isDirty();
  $("dirtyDot").hidden = !dirty;
  $("savePipeline").classList.toggle("unsaved", dirty);
  $("savePipeline").title = dirty ? "Unsaved changes. Save the pipeline (Ctrl+S)" : "Save the pipeline (Ctrl+S)";
}
setInterval(updateDirty, 800);

// Replace the grid with a saved pipeline. Returns a list of problems (e.g. channels that no longer exist).
// restore: undo/redo going back to an earlier state of the same grid, so open block tabs, run marks,
// the view and the selection stay where they can.
function loadGraph(data, { restore = false } = {}) {
  const was = restore ? { selected, editing: currentView === "block" ? editingBlock?.id : null } : null;
  if (!restore) {
    [...blocks].forEach((b) => closeTab(findTab(`block:${b.id}`)));
    runStatus.clear();
  }
  blocks.length = 0;
  connections.length = 0;
  for (const k of Object.keys(blockCounters)) delete blockCounters[k];
  const problems = [];
  const byId = new Map();
  for (const s of data.blocks || []) {
    const type = BLOCK_TYPES.find((t) => t.id === s.type);
    if (!type) { problems.push(`channel "${s.type}" no longer exists`); continue; }
    const b = { kind: "block", id: s.id, n: s.n || 1, type: type.id, x: s.x, y: s.y, script: s.script ?? type.script };
    if (s.name) b.name = s.name;
    if (type.custom) {
      b.props = { ...type.defaults, ...JSON.parse(JSON.stringify(s.props || {})) };
      if (type.op === "publish") b.props.slots = b.props.slots || [];
      if (s.baseProps) b.baseProps = s.baseProps;
    }
    blocks.push(b);
    byId.set(s.id, b);
    nextBlockId = Math.max(nextBlockId, s.id);
    blockCounters[type.id] = Math.max(blockCounters[type.id] || 0, b.n);
  }
  for (const c of data.connections || []) {
    const from = byId.get(c.from), to = byId.get(c.to);
    if (!from || !to) continue;
    if (c.out >= blockType(from).outputs.length || c.in >= ins(to).length) { problems.push(`a connection into ${blockTitle(to)} no longer fits`); continue; }
    connections.push({ kind: "connection", from, out: c.out, to, in: c.in });
  }
  compactPublishBlocks();
  if (restore) {
    afterRestore(was, byId);
    return problems;
  }
  if (data.view) Object.assign(view, data.view);
  setSelected(null);
  showPipeline();
  return problems;
}

function afterRestore(was, byId) {
  // Block tabs: close the ones whose block is gone, rename the rest, and point the open editor at the new copy
  for (const tab of [...tabsEl.children]) {
    const m = tab.dataset.key.match(/^block:(\d+)$/);
    if (!m) continue;
    const b = byId.get(Number(m[1]));
    if (!b || !blocks.includes(b)) { closeTab(tab); continue; }
    tab.querySelector(".tab-label").textContent = `${blockTitle(b)} · main.nf`;
  }
  if (was.editing != null && byId.get(was.editing) && currentView === "block") {
    const b = byId.get(was.editing);
    if (scriptText.value !== b.script) showBlockEditor(b);
    else { editingBlock = b; updateEditorState(); }
  }
  for (const id of [...runStatus.keys()]) if (!byId.has(id)) runStatus.delete(id);
  // Keep the same block or connection selected if it still exists
  const s = was.selected;
  let sel = null;
  if (s?.kind === "block") sel = byId.get(s.id) || null;
  else if (s?.kind === "connection") {
    sel = connections.find((c) => c.from.id === s.from.id && c.out === s.out && c.to.id === s.to.id && c.in === s.in) || null;
  }
  setSelected(sel);
}

// ---------- Undo / redo (the grid: blocks, connections, settings, names and block scripts) ----------
// The grid is recorded once each change settles (not mid-drag or mid-word), so one drag or one burst of
// typing is one step. Panning and zooming aren't changes. Opening a pipeline starts a fresh history.
const UNDO_LIMIT = 200;
const undoStack = [], redoStack = [];
let historyTop = null;   // the grid as last recorded
let pointerHeld = false; // a drag on the grid is under way
let lastTyped = 0;       // time of the last keystroke or edit in a field
const gridState = () => { const { blocks: b, connections: c } = serializeGraph(); return JSON.stringify({ blocks: b, connections: c }); };

function recordHistory() {
  if (pointerHeld || Date.now() - lastTyped < 600) return;
  const s = gridState();
  if (historyTop === null) { historyTop = s; return; }
  if (s === historyTop) return;
  undoStack.push(historyTop);
  if (undoStack.length > UNDO_LIMIT) undoStack.shift();
  redoStack.length = 0;
  historyTop = s;
  updateUndoButtons();
}
function resetHistory() {
  undoStack.length = 0;
  redoStack.length = 0;
  historyTop = gridState();
  updateUndoButtons();
}
function stepHistory(from, to, verb) {
  lastTyped = 0;
  recordHistory(); // a change that hasn't been recorded yet is undone first
  if (!from.length) { flashStatus(`Nothing to ${verb}.`); return; }
  to.push(historyTop);
  historyTop = from.pop();
  const before = blocks.length;
  loadGraph(JSON.parse(historyTop), { restore: true });
  updateUndoButtons();
  updateDirty();
  const diff = blocks.length - before;
  flashStatus(`${verb === "undo" ? "Undid" : "Redid"} a change` +
    (diff ? ` (${Math.abs(diff)} block${Math.abs(diff) === 1 ? "" : "s"} ${diff > 0 ? "back" : "removed"})` : "") + ".");
}
const undo = () => stepHistory(undoStack, redoStack, "undo");
const redo = () => stepHistory(redoStack, undoStack, "redo");

function updateUndoButtons() {
  $("undoBtn").disabled = !undoStack.length;
  $("redoBtn").disabled = !redoStack.length;
}
document.addEventListener("pointerdown", (e) => { if (e.target === canvas) pointerHeld = true; }, true);
window.addEventListener("pointerup", () => { pointerHeld = false; }, true);
window.addEventListener("blur", () => { pointerHeld = false; });
for (const t of ["input", "keydown"]) document.addEventListener(t, () => { lastTyped = Date.now(); }, true);
setInterval(recordHistory, 300);
$("undoBtn").addEventListener("click", undo);
$("redoBtn").addEventListener("click", redo);

async function savePipeline(saveAs = false) {
  const res = await api.savePipeline(serializeGraph(), saveAs ? null : savePath, saveAs);
  if (res.ok) {
    savePath = res.path;
    savedSnapshot = snapshot();
    updateDirty();
    // Saving inside the project also refreshes its specifications.md
    const inProject = currentProject && projectRelative(res.path) !== res.path;
    const spec = inProject ? await updateSpec() : null;
    flashStatus(`Saved ${blocks.length} block${blocks.length === 1 ? "" : "s"} to ${res.path}` +
      (spec?.ok ? " and updated specifications.md" : spec?.skipped ? ` (${spec.message})` : spec && spec.ok === false ? ` (couldn't update specifications.md: ${spec.error})` : ""),
      spec?.ok === false);
    if (currentProject) refreshExplorer();
  } else if (!res.canceled) {
    flashStatus(`Couldn't save: ${res.error}`, true);
  }
}

const confirmReplace = (what) => !blocks.length || !isDirty() ||
  window.confirm(`Replace the blocks on the grid with ${what}?\n\nYour unsaved changes will be lost.`);

function applyLoaded(res, label) {
  const problems = loadGraph(res.data);
  savePath = res.path;
  savedSnapshot = snapshot();
  updateDirty();
  resetHistory();
  flashStatus(problems.length
    ? `Opened ${label} with problems: ${problems.join("; ")}`
    : `Opened ${label}: ${blocks.length} blocks, ${connections.length} connections`, problems.length > 0);
}

// File → Open Pipeline…
async function openPipelineFile() {
  const res = await api.openPipeline();
  if (!res) return;
  if (!res.ok) { flashStatus(`Couldn't open: ${res.error}`, true); return; }
  if (!confirmReplace("this pipeline")) return;
  applyLoaded(res, res.path.split(/[\/]/).pop());
}

// After a project opens: reload its saved pipeline, if it has one
async function openProjectPipeline() {
  await channelsReady;
  await projectBlocksReady;
  savePath = null;
  const res = await api.loadProjectPipeline();
  if (!res) { if (!blocks.length) { savedSnapshot = snapshot(); updateDirty(); } }
  else if (!res.ok) flashStatus(`Couldn't open the saved pipeline: ${res.error}`, true);
  else if (confirmReplace("this project's saved pipeline")) applyLoaded(res, "saved pipeline");
  // Every project gets a specifications.md (made now for projects that don't have one yet)
  await updateSpec({ onlyIfMissing: true });
}

$("savePipeline").addEventListener("click", () => savePipeline());
$("menuSave").addEventListener("click", () => { fileMenu.classList.remove("open"); savePipeline(); });
$("menuSaveAs").addEventListener("click", () => { fileMenu.classList.remove("open"); savePipeline(true); });
$("menuOpenPipeline").addEventListener("click", () => { fileMenu.classList.remove("open"); openPipelineFile(); });
// ---------- Save the grid to the pre-made pipelines ----------
// Writes pipelines/<name>/ with README.md, pipeline.json (same format as the bundled pipelines) and the
// example files of File blocks (used by stub runs). It then shows in the Pre-made pipelines tab.
const premadeId = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 64);

function gridToPremade(title, description) {
  const keyOf = new Map(), used = new Set(), files = {}, specs = [];
  for (const b of flowOrder()) {
    const t = blockType(b);
    const base = premadeId(b.name || (t.custom ? b.props.outName || t.op : t.name || t.label)) || "block";
    let key = base;
    for (let i = 2; used.has(key); i++) key = `${base}_${i}`;
    used.add(key);
    keyOf.set(b, key);
    const spec = { key, module: b.type, x: Math.round(b.x), y: Math.round(b.y) };
    if (b.name) spec.name = b.name;
    if (t.custom) {
      const props = JSON.parse(JSON.stringify(b.props));
      const stub = props.stubContent;
      delete props.stubContent;
      spec.props = props;
      if (t.op === "file" && typeof stub === "string") {
        const ext = ((props.path || "").split(/[\\/]/).pop().match(/\.[A-Za-z0-9]{1,10}$/) || [""])[0];
        spec.stubFile = `stub_${key}${ext}`;
        files[spec.stubFile] = stub;
      }
    } else if (b.script !== t.script) {
      spec.scriptEdits = [{ find: t.script, replace: b.script }]; // this block's edited copy of the script
    }
    specs.push(spec);
  }
  const conns = connections.map((c) => ({
    from: keyOf.get(c.from), out: blockType(c.from).outputs[c.out].name,
    to: keyOf.get(c.to), in: ins(c.to)[c.in].name,
  }));
  const list = (items) => (items.length ? `\n${items.map((x) => `    ${JSON.stringify(x)}`).join(",\n")}\n  ` : "");
  files["pipeline.json"] = `{\n  "name": ${JSON.stringify(title)},\n  "blocks": [${list(specs)}],\n  "connections": [${list(conns)}]\n}\n`;

  const steps = flowOrder().map((b, i) => {
    const t = blockType(b);
    const from = connections.filter((c) => c.to === b).map((c) => stepName(c.from));
    const name = stepName(b);
    return `${i + 1}. **${name}**${name === t.label ? "" : ` (${t.label})`}${from.length ? ` ← ${[...new Set(from)].join(", ")}` : ""}`;
  });
  files["README.md"] = [
    `# ${title}`, "",
    description.trim() || "A pipeline saved from the PipeBuilder grid.", "",
    "## Steps", "",
    ...steps, "",
    `${specs.length} blocks · ${conns.length} connections. Saved with PipeBuilder on ${new Date().toISOString().slice(0, 10)}.`, "",
  ].join("\n");
  return files;
}

const pm = { modal: $("premadeModal"), name: $("premadeName"), desc: $("premadeDesc") };
function updatePremadeDialog() {
  const id = premadeId(pm.name.value);
  $("premadePath").textContent = `${APP.premadeDir || "pipelines"}\\${id || "…"}`;
  const builtIn = PIPELINES.find((p) => p.id === id && !p.saved);
  const taken = PIPELINES.find((p) => p.id === id);
  $("premadeError").textContent = builtIn && !APP.premadeBundled
    ? `"${id}" is the name of a pipeline that comes with PipeBuilder. Choose another name.` : "";
  const projectBlocks = [...new Set(blocks.filter((b) => blockType(b).project).map((b) => blockType(b).label))];
  $("premadeInfo").textContent = [
    taken && !$("premadeError").textContent ? `A pipeline called "${id}" already exists: saving replaces it (the old one goes to the Recycle Bin).` : "",
    projectBlocks.length ? `Uses blocks from this project's blocks/ folder (${projectBlocks.join(", ")}): the pipeline only works in projects that have them.` : "",
  ].filter(Boolean).join(" ");
  $("premadeSave").disabled = !id || !!$("premadeError").textContent;
}
function openPremadeDialog() {
  fileMenu.classList.remove("open");
  if (!blocks.length) { flashStatus("The grid is empty: add blocks before saving it as a pipeline.", true); return; }
  pm.name.value = "";
  pm.desc.value = "";
  updatePremadeDialog();
  pm.modal.hidden = false;
  pm.name.focus();
}
const closePremadeDialog = () => { pm.modal.hidden = true; };
pm.name.addEventListener("input", updatePremadeDialog);
$("premadeCancel").addEventListener("click", closePremadeDialog);
$("menuSavePremade").addEventListener("click", openPremadeDialog);
$("savePremade").addEventListener("click", openPremadeDialog);
$("premadeSave").addEventListener("click", async () => {
  const title = pm.name.value.trim(), id = premadeId(title);
  if (!id) return;
  const files = gridToPremade(title, pm.desc.value);
  $("premadeSave").disabled = true;
  let res = await api.saveAsPremade({ id, files, overwrite: false });
  if (res?.exists && confirm(`A pipeline called "${id}" already exists.\n\nReplace it? The old one is moved to the Recycle Bin.`)) {
    res = await api.saveAsPremade({ id, files, overwrite: true });
  }
  $("premadeSave").disabled = false;
  if (res?.exists) return;
  if (!res?.ok) { $("premadeError").textContent = res?.error || "Couldn't save the pipeline."; return; }
  closePremadeDialog();
  await loadPipelines();
  document.querySelector('.activity[data-view="pipelinesView"]').click();
  flashStatus(`Saved ${title} to the pre-made pipelines${res.bundled ? " (in the app's pipelines/ folder, so it ships with the next build)" : ""}.`);
});

// Closing the window with unsaved changes asks first (the main process shows the question)
window.addEventListener("beforeunload", (e) => {
  if ((blocks.length && isDirty()) || dirtyBins().length || [...fileTabs.values()].some(isFileDirty) ||
      (running && currentRun.remote)) { e.preventDefault(); e.returnValue = ""; }
});

// ---------- Bins: Python scripts in <project>/bin/ ----------
// Nextflow puts the bin/ folder next to main.nf on the PATH of every process, so a block's command can
// run `my_script.py --in x --out y`. The Bins tab lists those scripts, edits them in a tab, makes new
// ones from templates, and turns a script into a block: its argparse arguments become the block's
// inputs, outputs and options, and "# PipeBuilder: conda/container ..." lines give its software.
const binTabs = new Map(); // "bin:<name>" -> { name, saved, text, path }
let shownBin = null;
const binText = $("binText");

const BIN_HEADER = (lines) => lines.map((l) => `# PipeBuilder: ${l}`).join("\n");
const BIN_TEMPLATES = [
  {
    id: "blank",
    label: "Basic script",
    text: "A command-line script with an input, an output and one option (argparse), ready to fill in.",
    name: "my_script",
    code: (name) => `#!/usr/bin/env python3
"""${name}: say in one line what this script does.

Nextflow runs it from the project's bin/ folder. Use "Make block…" in PipeBuilder to turn it into a
block: arguments without a default become inputs, --out... arguments become outputs (their METAVAR
is the file extension) and arguments with a default become the block's options.
"""
${BIN_HEADER(["conda conda-forge::python=3.13 conda-forge::pandas=3.1.1", "container community.wave.seqera.io/library/python_pandas:e590fd4a1ddff69e"])}

import argparse


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--input", required=True, metavar="TXT", help="File to read")
    parser.add_argument("--out", required=True, metavar="TXT", help="File to write")
    parser.add_argument("--min-length", type=int, default=0, help="Leave out lines shorter than this")
    args = parser.parse_args()

    with open(args.input) as src, open(args.out, "w") as dst:
        for line in src:
            if len(line.rstrip("\\n")) >= args.min_length:
                dst.write(line)


if __name__ == "__main__":
    main()
`,
  },
  {
    id: "circos",
    label: "Circos plot of a genome annotation",
    text: "pyCirclize draws CDS on each strand, rRNA and tRNA around the contigs of a GFF (e.g. Prokka's).",
    name: "circos_plot",
    code: () => `#!/usr/bin/env python3
"""Circos plot of a genome annotation: CDS on each strand, rRNA and tRNA around the contigs.

Draws the plot with pyCirclize. It is a command-line
script so it can run as a pipeline step, e.g. on Prokka's genome.gff:

    circos_plot.py --gff genome.gff --out circos.png --title "Alteromonas macleodii"
"""
${BIN_HEADER(["label Circos plot", "category 11_annotation", "resources process_single",
    "conda conda-forge::pycirclize=1.10.1 conda-forge::matplotlib-base=3.11.2",
    "container community.wave.seqera.io/library/pycirclize_matplotlib-base:241029297270fa5f"])}

import argparse
from pathlib import Path

import matplotlib

matplotlib.use("Agg")  # a pipeline step has no screen: draw straight to a file
from matplotlib.patches import Patch
from pycirclize import Circos
from pycirclize.parser import Gff

COLOURS = {"Forward CDS": "tomato", "Reverse CDS": "skyblue", "rRNA": "lime", "tRNA": "magenta"}


def main():
    parser = argparse.ArgumentParser(description="Circos plot of a genome annotation (GFF).")
    parser.add_argument("--gff", required=True, metavar="GFF", help="Annotation in GFF3 format, e.g. Prokka's genome.gff")
    parser.add_argument("--out", required=True, metavar="PNG", help="Picture to write (.png, .svg or .pdf)")
    parser.add_argument("--title", default="", help="Text in the middle of the plot (default: the GFF's file name)")
    parser.add_argument("--major-interval", type=int, default=100000, help="Distance between labelled ticks, in bp")
    parser.add_argument("--dpi", type=int, default=300, help="Resolution of the picture")
    args = parser.parse_args()

    gff = Gff(args.gff)
    seqid2size = gff.get_seqid2size()
    space = 0 if len(seqid2size) == 1 else 2
    circos = Circos(seqid2size, space=space)
    title = args.title or Path(args.gff).stem
    circos.text(f"{title}\\n({len(circos.sectors)} contigs)", r=5, size=15)

    seqid2features = gff.get_seqid2features(feature_type=None)
    minor_interval = int(args.major_interval / 10)
    for sector in circos.sectors:
        # Outer ring: the contig with a scale in Kb
        outer_track = sector.add_track((99.7, 100))
        outer_track.axis(fc="black")
        if sector.size > minor_interval:
            outer_track.xticks_by_interval(args.major_interval, label_formatter=lambda v: f"{v / 1000:.0f} Kb")
            outer_track.xticks_by_interval(minor_interval, tick_length=1, show_label=False)

        # Inner rings: forward CDS, reverse CDS, rRNA, tRNA
        tracks = {
            "Forward CDS": sector.add_track((91, 98), r_pad_ratio=0.1),
            "Reverse CDS": sector.add_track((84, 91), r_pad_ratio=0.1),
            "rRNA": sector.add_track((77, 84), r_pad_ratio=0.1),
            "tRNA": sector.add_track((70, 77), r_pad_ratio=0.1),
        }
        for feature in seqid2features[sector.name]:
            if feature.type == "CDS":
                key = "Forward CDS" if feature.location.strand == 1 else "Reverse CDS"
            elif feature.type in ("rRNA", "tRNA"):
                key = feature.type
            else:
                continue
            tracks[key].genomic_features([feature], fc=COLOURS[key])

    fig = circos.plotfig()
    circos.ax.legend(
        handles=[Patch(color=colour, label=label) for label, colour in COLOURS.items()],
        bbox_to_anchor=(0.5, 0.45),
        loc="center",
        ncols=2,
    )
    fig.savefig(args.out, dpi=args.dpi, bbox_inches="tight")


if __name__ == "__main__":
    main()
`,
  },
];

const binKey = (name) => `bin:${name}`;
const dirtyBins = () => [...binTabs.values()].filter((b) => b.text !== b.saved);

// The first line of the module docstring, or of the first comment after the #! line
function binSummary(src) {
  const doc = src.match(/^(?:#[^\n]*\n|\s*\n)*\s*[rRuU]?("""|''')\s*([\s\S]*?)\1/);
  if (doc) return doc[2].trim().split(/\n\s*\n/)[0].replace(/\s+/g, " ");
  return (src.split("\n").find((l) => /^#(?!!)(?! PipeBuilder:)/.test(l)) || "").replace(/^#\s*/, "");
}

async function loadBins() {
  const list = currentProject ? (await api?.listBins()) || [] : [];
  const ul = $("binList");
  ul.replaceChildren();
  for (const f of list) {
    const li = document.createElement("li");
    li.className = "bin-item";
    li.dataset.name = f.name;
    li.title = `bin/${f.name}`;
    const name = document.createElement("div");
    name.className = "bin-name";
    name.textContent = f.name;
    const sum = document.createElement("div");
    sum.className = "bin-summary";
    sum.textContent = binSummary(f.head || "") || (f.name.endsWith(".py") ? "No description: add a docstring at the top." : "");
    const actions = document.createElement("div");
    actions.className = "bin-actions";
    const make = Object.assign(document.createElement("button"), { textContent: "Make block…", title: "Turn this script into a block for the grid" });
    make.dataset.act = "block";
    const del = Object.assign(document.createElement("button"), { textContent: "🗑", title: "Move to the Recycle Bin" });
    del.dataset.act = "delete";
    if (f.name.endsWith(".py")) actions.append(make);
    actions.append(del);
    li.append(name, sum, actions);
    li.classList.toggle("dirty", binTabs.get(binKey(f.name))?.text !== binTabs.get(binKey(f.name))?.saved);
    li.classList.toggle("active", shownBin?.name === f.name && currentView === "bin");
    ul.appendChild(li);
  }
  $("newBin").disabled = !currentProject;
  $("binsEmpty").hidden = list.length > 0;
  $("binsEmpty").textContent = currentProject
    ? "No scripts yet. Use New script… to start one, e.g. the Circos plot template."
    : "Open or create a project first: scripts are saved in its bin/ folder.";
  return list;
}

$("binList").addEventListener("click", async (e) => {
  const li = e.target.closest(".bin-item");
  if (!li) return;
  const act = e.target.closest("button")?.dataset.act;
  if (act === "delete") return deleteBin(li.dataset.name);
  if (act === "block") { await openBin(li.dataset.name); return makeBlockFromBin(); }
  openBin(li.dataset.name);
});

async function openBin(name) {
  const key = binKey(name);
  const tab = findTab(key);
  if (tab) { activateTab(tab); return true; }
  const res = await api.readBin(name);
  if (!res?.ok) { flashStatus(`Couldn't open bin/${name}: ${res?.error}`, true); return false; }
  const text = res.content.replace(/\r\n/g, "\n");
  binTabs.set(key, { name, saved: text, text, path: res.path });
  activateTab(makeTab(key, name, `bin/${name}`));
  return true;
}

function showBinEditor(bin) {
  setView("bin");
  shownBin = bin;
  $("binTitle").textContent = `bin/${bin.name}`;
  $("binNote").textContent = `${bin.path}. Steps run it by name (${bin.name} …); it's saved with Linux line endings and marked executable.`;
  binText.value = bin.text;
  binText.scrollTop = 0;
  $("binMakeBlock").hidden = !bin.name.endsWith(".py");
  $("binCheck").hidden = !bin.name.endsWith(".py");
  updateBinState();
  [...$("binList").children].forEach((li) => li.classList.toggle("active", li.dataset.name === bin.name));
}

function updateBinState() {
  if (!shownBin) return;
  $("binGutter").textContent = lineNumbers(binText.value);
  const dirty = shownBin.text !== shownBin.saved;
  $("binBadge").textContent = dirty ? "Unsaved" : "Saved";
  $("binBadge").classList.toggle("modified", dirty);
  findTab(binKey(shownBin.name))?.classList.toggle("unsaved", dirty);
  $("binList").querySelector(`[data-name="${CSS.escape(shownBin.name)}"]`)?.classList.toggle("dirty", dirty);
}

binText.addEventListener("input", () => { if (shownBin) { shownBin.text = binText.value; updateBinState(); } });
binText.addEventListener("scroll", () => { $("binGutter").scrollTop = binText.scrollTop; });
binText.addEventListener("keydown", (e) => {
  if (e.key !== "Tab") return;
  e.preventDefault();
  const { selectionStart: s, selectionEnd: end, value } = binText;
  const lineStart = value.lastIndexOf("\n", s - 1) + 1;
  if (s === end && !e.shiftKey) {
    binText.setRangeText("    ", s, end, "end");
  } else {
    // Indent / unindent every selected line by 4 spaces
    const block = value.slice(lineStart, end);
    const changed = e.shiftKey ? block.replace(/^ {1,4}/gm, "") : block.replace(/^/gm, "    ");
    binText.setRangeText(changed, lineStart, end, "select");
  }
  binText.dispatchEvent(new Event("input"));
});

async function saveBin(bin = shownBin) {
  if (!bin) return false;
  const res = await api.writeBin({ name: bin.name, content: bin.text });
  if (!res?.ok) { flashStatus(`Couldn't save bin/${bin.name}: ${res?.error}`, true); return false; }
  bin.saved = bin.text;
  updateBinState();
  loadBins();
  flashStatus(`Saved bin/${bin.name}.`);
  return true;
}
$("binSave").addEventListener("click", () => saveBin());

$("binCheck").addEventListener("click", async () => {
  if (!shownBin) return;
  const bin = shownBin;
  $("binCheck").disabled = true;
  const res = await api.checkPython(bin.text);
  $("binCheck").disabled = false;
  if (!res.available) { flashStatus("Python isn't installed on this computer (or not on the PATH), so the script couldn't be checked.", true); return; }
  if (res.ok) { flashStatus(`bin/${bin.name}: no syntax errors.`); return; }
  flashStatus(`bin/${bin.name}, line ${res.line}: ${res.msg}`, true);
  if (shownBin === bin && res.line) { // put the cursor on the line
    const lines = binText.value.split("\n");
    const start = lines.slice(0, res.line - 1).reduce((n, l) => n + l.length + 1, 0);
    binText.focus();
    binText.setSelectionRange(start, start + (lines[res.line - 1] || "").length);
    binText.scrollTop = Math.max(0, (res.line - 5) * 20);
  }
});

async function deleteBin(name) {
  const bin = binTabs.get(binKey(name));
  if (!window.confirm(`Move bin/${name} to the Recycle Bin?${bin && bin.text !== bin.saved ? "\n\nIts unsaved changes will be lost." : ""}`)) return;
  const res = await api.deleteBin(name);
  if (!res?.ok) { flashStatus(`Couldn't delete bin/${name}: ${res?.error}`, true); return; }
  const tab = findTab(binKey(name));
  if (tab) { binTabs.get(binKey(name)).saved = binTabs.get(binKey(name)).text; closeTab(tab); }
  loadBins();
  flashStatus(`Moved bin/${name} to the Recycle Bin.`);
}

// ---- New script dialog ----
let binTemplate = BIN_TEMPLATES[0].id;
const binFileName = () => {
  const raw = $("binName").value.trim().replace(/\.py$/i, "");
  return raw ? `${raw.replace(/[^A-Za-z0-9_-]+/g, "_").replace(/^[_-]+/, "").slice(0, 60)}.py` : "";
};
function renderBinTemplates() {
  $("binTemplates").replaceChildren(...BIN_TEMPLATES.map((t) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "bin-template" + (t.id === binTemplate ? " active" : "");
    b.dataset.id = t.id;
    const l = Object.assign(document.createElement("div"), { className: "bt-label", textContent: t.label });
    const d = Object.assign(document.createElement("div"), { className: "bt-text", textContent: t.text });
    b.append(l, d);
    return b;
  }));
}
function updateBinDialog() {
  const name = binFileName();
  $("binPath").textContent = `${currentProject?.path || ""}\\bin\\${name || "…"}`;
  const taken = [...$("binList").children].some((li) => li.dataset.name === name);
  $("binError").textContent = taken ? `bin/${name} already exists.` : "";
  $("binCreate").disabled = !name || taken;
}
function openBinDialog() {
  if (!currentProject) { flashStatus("Open or create a project first: scripts are saved in its bin/ folder.", true); return; }
  binTemplate = BIN_TEMPLATES[0].id;
  $("binName").value = "";
  $("binName").placeholder = `e.g. ${BIN_TEMPLATES[0].name}`;
  renderBinTemplates();
  updateBinDialog();
  $("binModal").hidden = false;
  $("binName").focus();
}
const closeBinDialog = () => { $("binModal").hidden = true; };
$("newBin").addEventListener("click", openBinDialog);
$("binCancel").addEventListener("click", closeBinDialog);
$("binName").addEventListener("input", updateBinDialog);
$("binTemplates").addEventListener("click", (e) => {
  const b = e.target.closest(".bin-template");
  if (!b) return;
  const prevDefault = BIN_TEMPLATES.find((t) => t.id === binTemplate)?.name;
  binTemplate = b.dataset.id;
  const t = BIN_TEMPLATES.find((x) => x.id === binTemplate);
  // Suggest the template's file name unless the user typed their own
  if (!$("binName").value.trim() || $("binName").value.trim() === prevDefault) $("binName").value = t.name;
  $("binName").placeholder = `e.g. ${t.name}`;
  renderBinTemplates();
  updateBinDialog();
});
$("binCreate").addEventListener("click", async () => {
  const name = binFileName();
  if (!name) return;
  const t = BIN_TEMPLATES.find((x) => x.id === binTemplate);
  $("binCreate").disabled = true;
  const res = await api.writeBin({ name, content: t.code(name.replace(/\.py$/, "")), create: true });
  if (!res?.ok) { $("binError").textContent = res?.error || "Couldn't create the script."; $("binCreate").disabled = false; return; }
  closeBinDialog();
  await loadBins();
  await openBin(name);
  refreshExplorer();
  flashStatus(`Made bin/${name}.`);
});

// ---- Make block from a script ----
// Each parser.add_argument(...) call in the script, with its flags and keyword values
function pyArgCalls(src) {
  const calls = [];
  const re = /\.add_argument\s*\(/g;
  let m;
  while ((m = re.exec(src))) {
    let i = re.lastIndex, depth = 1, quote = null;
    for (; i < src.length && depth; i++) {
      const ch = src[i];
      if (quote) {
        if (ch === "\\") i++;
        else if (src.startsWith(quote, i)) { i += quote.length - 1; quote = null; }
      } else if (ch === "#") { i = src.indexOf("\n", i); if (i < 0) break; }
      else if (ch === '"' || ch === "'") quote = src.startsWith(ch.repeat(3), i) ? (i += 2, ch.repeat(3)) : ch;
      else if (ch === "(" || ch === "[" || ch === "{") depth++;
      else if (ch === ")" || ch === "]" || ch === "}") depth--;
    }
    calls.push(src.slice(re.lastIndex, i - 1));
    re.lastIndex = i;
  }
  const str = /^\s*[rRbBuUfF]?("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')/;
  const unq = (s) => s.slice(1, -1).replace(/\\(.)/g, "$1");
  return calls.map((body) => {
    const flags = [];
    let rest = body;
    for (let s; (s = rest.match(str)); ) { flags.push(unq(s[1])); rest = rest.slice(s[0].length).replace(/^\s*,/, ""); }
    const kw = (k) => {
      const v = rest.match(new RegExp(`\\b${k}\\s*=\\s*([rRuUfF]?(?:"(?:[^"\\\\]|\\\\.)*"|'(?:[^'\\\\]|\\\\.)*')|[^,)]+)`));
      if (!v) return undefined;
      const t = v[1].trim();
      return /^[rRuUfF]?["']/.test(t) ? unq(t.replace(/^[rRuUfF]/, "")) : t;
    };
    const long = flags.find((f) => f.startsWith("--")) || flags.find((f) => f.startsWith("-")) || flags[0] || "";
    const dest = (kw("dest") || long.replace(/^-+/, "")).replace(/-/g, "_");
    return {
      flag: long.startsWith("-") ? long : "", dest, positional: !long.startsWith("-"),
      help: kw("help") || "", metavar: kw("metavar"), default: kw("default"),
      required: kw("required") === "True", action: kw("action"), nargs: kw("nargs"),
    };
  }).filter((a) => a.dest && a.dest !== "help" && a.dest !== "h");
}

// The block form for a script: inputs, outputs, options, software and the command that runs it
function binBlockForm(name, src) {
  const stem = name.replace(/\.py$/, "");
  const meta = {};
  for (const m of src.matchAll(/^#\s*PipeBuilder:\s*(\w+)\s+(.+?)\s*$/gm)) meta[m[1].toLowerCase()] = m[2];
  // A Nextflow-safe variable name: "input", "file", "path"... are reserved, so they become "input_file"...
  const ident = (s) => {
    const n = (/^[A-Za-z]/.test(s) ? s : `in_${s}`).replace(/\W/g, "_");
    return RESERVED_NAMES.has(n) || BLOCK_ROOTS.has(n) ? `${n}_file` : n;
  };
  const ext = (a) => (a.metavar && /^[A-Za-z0-9]{1,8}$/.test(a.metavar) ? a.metavar.toLowerCase() : "");
  const args = pyArgCalls(src);
  const isOut = (a) => /^out(put)?(_|$)/.test(a.dest);
  const isOption = (a) => !isOut(a) && !a.positional && (a.default !== undefined || /store_/.test(a.action || "") || !a.required);
  const outs = args.filter(isOut), opts = args.filter(isOption), ins = args.filter((a) => !isOut(a) && !isOption(a));

  const inputs = ins.map((a) => ({ name: ident(a.dest), kind: "file", type: ext(a) || "any", text: a.help }));
  const outputs = outs.map((a) => {
    const e = ext(a) || "out";
    const suffix = outs.length > 1 ? a.dest.replace(/^out(put)?_?/, "") || a.dest : stem;
    return { name: outs.length > 1 ? ident(a.dest) : "output", kind: "file", type: e, pattern: `\${sample_id}_${suffix}.${e}`, text: a.help };
  });
  const command = [name,
    ...ins.map((a, i) => (a.positional ? `\${${inputs[i].name}}` : `${a.flag} \${${inputs[i].name}}`)),
    ...outs.map((a, i) => (a.positional ? outputs[i].pattern : `${a.flag} ${outputs[i].pattern}`)),
    "${args}"];
  const params = opts.map((a) => ({
    name: a.flag || a.dest,
    text: [a.help, a.default !== undefined && a.default !== '""' && a.default !== "" ? `(default: ${a.default})` : ""].filter(Boolean).join(" "),
  }));
  const cats = new Set([...CATEGORIES.map((c) => c.category), ...PROJECT_TYPES.map((t) => t.category)]);
  const label = meta.label || stem.replace(/[_-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  return {
    label,
    // "# PipeBuilder: category 11_annotation" picks the folder; otherwise scripts go in their own
    category: meta.category && /^[A-Za-z0-9_-]+$/.test(meta.category) ? meta.category
      : [...cats].find((c) => /^\d+_scripts$/.test(c)) || `${String(CATEGORIES.length + 1).padStart(2, "0")}_scripts`,
    summary: binSummary(src),
    homepage: "",
    conda: meta.conda || "",
    container: meta.container || "",
    resources: ["process_single", "process_low", "process_medium", "process_high"].includes(meta.resources) ? meta.resources : "process_single",
    inputs, outputs, params,
    command: command.join(" \\\n    "),
    _found: { inputs: ins.length, outputs: outs.length, options: opts.length },
  };
}

async function makeBlockFromBin() {
  const bin = shownBin;
  if (!bin) return;
  if (DEMO) { showLocked("Turning a script into a block"); return; }
  if (bin.text !== bin.saved && !(await saveBin(bin))) return;
  await projectBlocksReady;
  const form = binBlockForm(bin.name, bin.text);
  const { _found, ...prefill } = form;
  const existing = PROJECT_TYPES.find((t) => t.name === blockSlug(form.label));
  if (existing && !window.confirm(`This project already has a block called "${existing.label}".\n\nUpdate that block from bin/${bin.name}?`)) return;
  openBlockDialog(existing || null, prefill);
  const missing = [!_found.inputs && "inputs (arguments without a default)", !_found.outputs && "outputs (--out… arguments)"].filter(Boolean);
  $("bkError").classList.toggle("info", !missing.length);
  $("bkError").textContent = missing.length
    ? `No ${missing.join(" or ")} were found in bin/${bin.name}'s argparse arguments: add them here, or in the script.`
    : `Filled in from bin/${bin.name}: ${_found.inputs} input${_found.inputs === 1 ? "" : "s"}, ${_found.outputs} output${_found.outputs === 1 ? "" : "s"} and ${_found.options} option${_found.options === 1 ? "" : "s"}. Check them, then Save.`;
}
$("binMakeBlock").addEventListener("click", makeBlockFromBin);

// ---------- specifications.md ----------
// Every project gets a specifications.md (Objective, then Pipeline, Environment and Resources tables). The three
// tables sit between PipeBuilder markers and are rebuilt from the grid on every save; the Objective and
// anything else outside the markers is the user's and is never changed.
const SPEC_SECTIONS = ["steps", "environment", "resources"];
const specStart = (k) => `<!-- PipeBuilder:${k}:start (rebuilt from the grid when you save; edits here are replaced) -->`;
const specEnd = (k) => `<!-- PipeBuilder:${k}:end -->`;
const specMarker = (k, edge) => new RegExp(`<!-- PipeBuilder:${k}:${edge}\\b[^>]*-->`);
// nf-core's usual resources per label, used when nextflow.config doesn't set them
const LABEL_DEFAULTS = {
  process_single: { cpus: 1, mem: "6 GB" },
  process_low: { cpus: 2, mem: "12 GB" },
  process_medium: { cpus: 6, mem: "36 GB" },
  process_high: { cpus: 12, mem: "72 GB" },
};
const PASS_OPS = (t) => t.custom && !["file", "value", "publish"].includes(t.op);

// A step's name in the document: its own name, or the module label (numbered only if used twice)
function stepName(b) {
  const t = blockType(b);
  if (b.name) return b.name;
  if (t.custom) return t.op === "file" ? b.props.outName : t.op === "value" ? `${b.props.outName} (value)` : t.label;
  return blocks.filter((x) => x.type === b.type).length > 1 ? `${t.label} #${b.n}` : t.label;
}

// Where input i of block b really comes from, looking through channel operators (.map, .collect, ...)
function realSources(b, i, ops = [], seen = new Set()) {
  const c = incoming(b, i);
  if (!c) return [];
  const src = c.from;
  if (PASS_OPS(blockType(src)) && !seen.has(src)) {
    seen.add(src);
    const op = `.${blockType(src).op}`;
    return ins(src).flatMap((_, k) => realSources(src, k, [op, ...ops], seen));
  }
  return [{ block: src, out: c.out, ops }];
}

// Blocks in the order data flows through them
function flowOrder() {
  const order = [], placed = new Set();
  let left = [...blocks];
  while (left.length) {
    const ready = left.filter((b) => connections.filter((c) => c.to === b).every((c) => placed.has(c.from)));
    const next = ready.length ? ready : [left[0]]; // a loop: just carry on
    for (const b of next) { order.push(b); placed.add(b); }
    left = left.filter((b) => !placed.has(b));
  }
  return order;
}

const mdCell = (s) => String(s ?? "").replace(/\|/g, "\\|").replace(/\r?\n/g, " ").trim() || " ";
// (The mermaid pipeline diagram that used to be built here is saved in archive/spec-diagram.js.)

function specSteps() {
  const rows = ["| Step | Input type | Depends on |", "|---|---|---|"];
  const steps = flowOrder().filter((b) => !blockType(b).custom);
  for (const b of steps) {
    const inputs = ins(b).map((p) => `${p.name} (${typesOf(p).join(" or ")})`);
    const deps = new Set(), files = new Set();
    ins(b).forEach((_, i) => {
      for (const s of realSources(b, i)) (blockType(s.block).custom ? files : deps).add(stepName(s.block));
    });
    const dependsOn = deps.size ? [...deps].join(", ") : files.size ? `- (input: ${[...files].join(", ")})` : "-";
    rows.push(`| ${mdCell(stepName(b))} | ${mdCell(inputs.join("<br>") || "-")} | ${mdCell(dependsOn)} |`);
  }
  if (!steps.length) rows.push("| *(no steps on the grid yet)* |  |  |");
  return rows.join("\n");
}

function specEnvironment() {
  const rows = new Map(); // tool|version -> { tool, version, conda, containers: Map(image -> steps), steps }
  const missing = [];
  for (const b of flowOrder().filter((x) => !blockType(x).custom)) {
    const conda = b.script.match(/^\s*conda\s+['"]([^'"]+)['"]/m)?.[1] || "";
    const container = b.script.match(/^\s*container\s+['"]([^'"]+)['"]/m)?.[1] || "";
    if (!conda && !container) { missing.push(stepName(b)); continue; }
    const pkgs = conda ? conda.split(/\s+/).filter(Boolean) : [""];
    for (const pkg of pkgs) {
      const m = pkg.match(/^(?:[\w-]+::)?([^=<>\s]+)(?:[=<>]+(.+))?$/) || [];
      const tool = m[1] || container.split("/").pop().split(":")[0];
      const version = m[2] || container.split(":").pop().split("--")[0] || "";
      const key = `${tool}|${version}`;
      if (!rows.has(key)) rows.set(key, { tool, version, conda: pkg, containers: new Map(), steps: new Set() });
      const r = rows.get(key);
      r.steps.add(stepName(b));
      if (container) { if (!r.containers.has(container)) r.containers.set(container, new Set()); r.containers.get(container).add(stepName(b)); }
    }
  }
  const out = ["| Tool | Version | Conda package | Container | Used by |", "|---|---|---|---|---|"];
  for (const r of [...rows.values()].sort((a, b) => a.tool.localeCompare(b.tool))) {
    // A tool can sit in more than one image (alone, and combined with another tool): say which step uses which
    const images = [...r.containers].map(([img, steps]) => `\`${img}\`` + (r.containers.size > 1 ? ` (${[...steps].join(", ")})` : ""));
    out.push(`| ${mdCell(r.tool)} | ${mdCell(r.version)} | ${mdCell(r.conda ? `\`${r.conda}\`` : "-")} | ${mdCell(images.join("<br>") || "-")} | ${mdCell([...r.steps].join(", "))} |`);
  }
  if (!rows.size) out.push("| *(no steps on the grid yet)* |  |  |  |  |");
  if (missing.length) out.push("", `Steps with no conda package or container: ${missing.join(", ")}.`);
  return out.join("\n");
}

// cpus / memory per label from nextflow.config (withLabel: name { cpus = 4; memory = '8 GB' })
function configResources(config) {
  const res = {};
  for (const m of (config || "").matchAll(/withLabel\s*:\s*['"]?(\w+)['"]?\s*\{([^}]*)\}/g)) {
    if (res[m[1]]) continue;
    const cpus = m[2].match(/\bcpus\s*=\s*\{?\s*(\d+)/)?.[1];
    const mem = m[2].match(/\bmemory\s*=\s*\{?\s*['"]?(\d+(?:\.\d+)?)\s*\.?\s*([KMGT]B)/i);
    res[m[1]] = { cpus, mem: mem ? `${mem[1]} ${mem[2].toUpperCase()}` : null };
  }
  return res;
}

function specResources(config) {
  const fromConfig = configResources(config);
  const byLabel = new Map();
  for (const b of flowOrder().filter((x) => !blockType(x).custom)) {
    const label = b.script.match(/^\s*label\s+['"]([^'"]+)['"]/m)?.[1] || "(no label)";
    if (!byLabel.has(label)) byLabel.set(label, []);
    byLabel.get(label).push(stepName(b));
  }
  const rank = (l) => { const i = Object.keys(LABEL_DEFAULTS).indexOf(l); return i < 0 ? 99 : i; };
  let usedDefault = false;
  const out = ["| CPUs | RAM | Label | Process |", "|---|---|---|---|"];
  for (const [label, steps] of [...byLabel].sort((a, b) => rank(a[0]) - rank(b[0]) || a[0].localeCompare(b[0]))) {
    const cfg = fromConfig[label] || {}, def = LABEL_DEFAULTS[label];
    const val = (v, d) => (v ? String(v) : d != null ? (usedDefault = true, `${d}*`) : "?");
    out.push(`| ${val(cfg.cpus, def?.cpus)} | ${val(cfg.mem, def?.mem)} | ${mdCell(`\`${label}\``)} | ${mdCell(steps.join(", "))} |`);
  }
  if (!byLabel.size) out.push("| | | | *(no steps on the grid yet)* |");
  if (usedDefault) {
    out.push("", "\\* nf-core's usual value for this label. Set your own in nextflow.config, e.g. " +
      "`process { withLabel: process_high { cpus = 16; memory = '64 GB' } }`.");
  }
  return out.join("\n");
}

const SPEC_NOTE = "> Written by PipeBuilder. The three tables between the `PipeBuilder` markers are rebuilt";

function buildSpec(projectName, config) {
  const section = (k, body) => `${specStart(k)}\n${body}\n${specEnd(k)}`;
  return [
    `# ${projectName}: Specifications`,
    "",
    SPEC_NOTE,
    "> from the grid every time you save the pipeline. Everything outside them, like the Objective, is yours and is kept.",
    "",
    "# Objective",
    "",
    "<!-- Describe the pipeline: the question it answers, the data it starts from and what it produces. -->",
    "",
    "",
    "# Pipeline Steps",
    "",
    "## Pipeline Table",
    "",
    section("steps", specSteps()),
    "",
    "# Environment and Reproducibility",
    "",
    "Every step names a conda package and a container image. Nextflow uses whichever is turned on in",
    "nextflow.config (`conda.enabled`, `docker.enabled` or `singularity.enabled`).",
    "",
    section("environment", specEnvironment()),
    "",
    "# Resource Requirements",
    "",
    section("resources", specResources(config)),
    "",
  ].join("\n");
}

// Rebuild the generated sections of the project's specifications.md (or create it).
// onlyIfMissing: just create it for projects that don't have one yet.
async function updateSpec({ onlyIfMissing = false, open = false } = {}) {
  if (!currentProject || !api?.readSpec) return null;
  const cur = await api.readSpec();
  if (!cur || (onlyIfMissing && cur.content != null)) return null;
  const fresh = buildSpec(cur.project, cur.config);
  let text = fresh;
  if (cur.content != null) {
    const existing = cur.content.replace(/\r\n/g, "\n");
    if (!SPEC_SECTIONS.some((k) => specMarker(k, "start").test(existing))) {
      return { skipped: true, message: "specifications.md has no PipeBuilder sections, so it was left as it is." };
    }
    // The pipeline diagram has been taken out (see archive/spec-diagram.js): drop it from older files
    text = existing
      .replace(/(?:^# Pipeline Diagram[ \t]*\n\s*)?<!-- PipeBuilder:diagram:start\b[^>]*-->[\s\S]*?<!-- PipeBuilder:diagram:end -->\n*/m, "")
      .replace("> Written by PipeBuilder. The diagram and the three tables between the `PipeBuilder` markers are rebuilt", SPEC_NOTE);
    for (const k of SPEC_SECTIONS) {
      const a = text.match(specMarker(k, "start")), b = text.match(specMarker(k, "end"));
      if (!a || !b || b.index < a.index) continue; // the user removed this section: leave it out
      const fa = fresh.match(specMarker(k, "start")), fb = fresh.match(specMarker(k, "end"));
      text = text.slice(0, a.index) + fresh.slice(fa.index, fb.index) + text.slice(b.index);
    }
    if (text === existing) return { unchanged: true };
  }
  const res = await api.writeSpec(text);
  if (res.ok) {
    const tab = findTab("file:project:specifications.md");
    if (tab) closeTab(tab);
    if (cur.content == null) refreshExplorer();
    if (open) openFile({ source: "project", path: "specifications.md", name: "specifications.md" });
  }
  return res;
}

$("menuSpec").addEventListener("click", async () => {
  fileMenu.classList.remove("open");
  if (!currentProject) { flashStatus("Open or create a project first: specifications.md is written into the project.", true); return; }
  const res = await updateSpec({ open: true });
  if (res?.skipped) flashStatus(res.message, true);
  else if (res?.unchanged) { flashStatus("specifications.md is already up to date."); openFile({ source: "project", path: "specifications.md", name: "specifications.md" }); }
  else if (res && !res.ok) flashStatus(`Couldn't write specifications.md: ${res.error}`, true);
  else flashStatus("Updated specifications.md from the grid.");
});

// ---------- Keyboard shortcuts ----------
window.addEventListener("keydown", (e) => {
  const key = e.key.toLowerCase();
  // Ctrl+` shows/hides the terminal; while it has focus, every other key goes to the shell
  if (e.ctrlKey && (e.code === "Backquote" || e.key === "`")) { e.preventDefault(); toggleTerminal(); return; }
  if (e.target.closest?.("#terminalHost")) return;
  if (!$("lockedModal").hidden) {
    if (e.key === "Escape" || e.key === "Enter") { e.preventDefault(); closeLocked(); }
    return;
  }
  if (!pm.modal.hidden) {
    if (e.key === "Escape") closePremadeDialog();
    if (e.key === "Enter" && e.target === pm.name && !$("premadeSave").disabled) $("premadeSave").click();
    return;
  }
  if (!bk.modal.hidden) {
    if (e.key === "Escape") closeBlockDialog();
    return; // keys typed in the block dialog stay there (Delete mustn't remove grid blocks)
  }
  if (!$("binModal").hidden) {
    if (e.key === "Escape") closeBinDialog();
    if (e.key === "Enter" && !$("binCreate").disabled && e.target.tagName !== "BUTTON") $("binCreate").click();
    return;
  }
  // In a bin/ script tab, Ctrl+S saves the script (not the pipeline)
  if (e.ctrlKey && key === "s" && currentView === "bin") { e.preventDefault(); saveBin(); return; }
  if (e.ctrlKey && key === "s" && currentView === "file" && shownFile?.editable) { e.preventDefault(); saveFile(); return; }
  if (e.ctrlKey && e.shiftKey && key === "n") { e.preventDefault(); openNewProjectDialog(); return; }
  if (e.ctrlKey && !e.shiftKey && key === "o") { e.preventDefault(); openProject(); return; }
  if (e.ctrlKey && key === "s") { e.preventDefault(); savePipeline(e.shiftKey); return; }
  if (e.ctrlKey && key === "w") { e.preventDefault(); closeTab(tabsEl.querySelector(".tab.active")); return; }
  if (e.ctrlKey && e.shiftKey && key === "v" && currentView === "file" && !$("fileModeToggle").hidden) {
    e.preventDefault();
    $("fileModeToggle").querySelector("button:not(.active)")?.click();
    return;
  }
  if (isRemoteDialogOpen()) return;
  if (isDialogOpen()) {
    if (e.key === "Escape") closeNewProjectDialog();
    if (e.key === "Enter" && !np.create.disabled && e.target.tagName !== "BUTTON") np.create.click();
    return;
  }
  if (e.key === "Escape") fileMenu.classList.remove("open");
  if (["INPUT", "TEXTAREA", "SELECT"].includes(e.target.tagName) || currentView !== "pipeline") return;
  // Grid undo/redo (in a text field these keys stay with the field's own undo)
  if (e.ctrlKey && key === "z" && !e.shiftKey) { e.preventDefault(); undo(); return; }
  if (e.ctrlKey && (key === "y" || (key === "z" && e.shiftKey))) { e.preventDefault(); redo(); return; }

  const c = viewCenter();
  const step = e.shiftKey ? 200 : 60;
  switch (e.key) {
    case " ": spaceDown = true; canvas.style.cursor = "grab"; e.preventDefault(); return;
    case "Delete": case "Backspace": if (selected) { removeItem(selected); draw(); } return;
    case "Escape": setSelected(null); return;
    case "ArrowLeft": e.preventDefault(); panBy(step, 0); return;
    case "ArrowRight": e.preventDefault(); panBy(-step, 0); return;
    case "ArrowUp": e.preventDefault(); panBy(0, step); return;
    case "ArrowDown": e.preventDefault(); panBy(0, -step); return;
    case "+": case "=": zoomAt(c.x, c.y, 1.25); return;
    case "-": case "_": zoomAt(c.x, c.y, 1 / 1.25); return;
    case "0": zoomAt(c.x, c.y, 1 / view.scale); return;
    case "f": case "F": fitToBlocks(); return;
    case "Enter": if (selected?.kind === "block") openBlockEditor(selected); return;
  }
});
window.addEventListener("keyup", (e) => {
  if (e.key === " ") { spaceDown = false; canvas.style.cursor = "grab"; }
});

// ---------- Init ----------
view.x = 60; view.y = 60;
setView("pipeline");
resizeCanvas();
updateSelectionPanel();
const channelsReady = loadChannels().then(loadPipelines);
refreshDocker();

// Reopen the last Nextflow project, or show the empty explorer.
showProject(null);
api?.getLastProject().then((project) => { if (project) { showProject(project); openProjectPipeline(); } });

// ---------- Import from nf-core ----------
// The ⬇ nf-core buttons (Channels and Pipelines panels) open a small popover: links to nf-co.re to find a
// module or pipeline, and a box for its GitHub link, nf-co.re page or name. nfcore.js (main process) fetches it
// and writes each module as a project block in blocks/; a pipeline's modules all go in one folder.
const nfPop = $("nfcorePop");
function openNfCore(anchor) {
  if (DEMO) { showLocked("Importing from nf-core"); return; }
  const r = anchor.getBoundingClientRect();
  nfPop.hidden = false;
  nfPop.style.left = `${Math.min(r.left, window.innerWidth - nfPop.offsetWidth - 8)}px`;
  nfPop.style.top = `${Math.min(r.bottom + 4, window.innerHeight - nfPop.offsetHeight - 8)}px`;
  $("nfcoreInput").placeholder = anchor.closest("#pipelinesView") ? "e.g. nf-core/chipseq" : "e.g. samtools/sort";
  if (!currentProject) setNfStatus("Open a project first: imported blocks are saved in its blocks/ folder.", "err");
  $("nfcoreInput").focus();
  $("nfcoreInput").select();
}
function setNfStatus(text, kind = "") {
  const s = $("nfcoreStatus");
  s.className = `nfcore-status ${kind}`;
  s.textContent = text;
}
let nfBusy = false;
async function runNfImport() {
  const input = $("nfcoreInput").value.trim();
  if (nfBusy || !input) return;
  if (!currentProject) { setNfStatus("Open a project first: imported blocks are saved in its blocks/ folder.", "err"); return; }
  nfBusy = true;
  $("nfcoreImport").disabled = true;
  setNfStatus("Fetching from GitHub…", "busy");
  const off = api.onNfCoreProgress(({ done, total }) => setNfStatus(`Converting modules: ${done} of ${total}…`, "busy"));
  try {
    const res = await api.importNfCore(input);
    if (!res.ok) { setNfStatus(res.error, "err"); return; }
    const ok = res.blocks.filter((b) => b.dir), skipped = res.blocks.filter((b) => b.skipped), failed = res.blocks.filter((b) => b.error);
    const s = (n) => (n === 1 ? "" : "s");
    const lines = [];
    if (res.kind === "module") {
      const b = res.blocks[0];
      lines.push(b.skipped ? `${b.title} is ${b.skipped}.` : `${b.updated ? "Updated" : "Added"} ${b.title} as a block in ${b.dir}/.`);
      if (b.notes?.length) lines.push(`Note: ${b.notes.join("; ")}.`);
    } else {
      lines.push(`${res.title}: ${ok.length} module${s(ok.length)} added as blocks in blocks/${res.category}/.`);
      if (skipped.length) lines.push(`${skipped.length} already in the project: ${skipped.map((b) => b.title).join(", ")}.`);
      if (failed.length) lines.push(`${failed.length} couldn't be converted: ${failed.map((b) => `${b.title} (${b.error})`).join("; ")}.`);
      if (res.bin.copied.length) lines.push(`Copied to bin/: ${res.bin.copied.join(", ")}.`);
      if (res.bin.kept.length) lines.push(`Already in bin/ (kept yours): ${res.bin.kept.join(", ")}.`);
      if (res.reference) lines.push(`Its README, workflows and configs are in ${res.reference}/, to see how it connects the blocks.`);
    }
    setNfStatus(lines.join("\n"), failed.length ? "warn" : "ok");
    flashStatus(lines[0]);
    await loadProjectBlocks();
    refreshExplorer();
    if (typeof loadBins === "function" && res.bin?.copied.length) loadBins();
  } catch (err) {
    setNfStatus(`Import failed: ${err.message}`, "err");
  } finally {
    off();
    nfBusy = false;
    $("nfcoreImport").disabled = false;
  }
}
document.querySelectorAll(".nfcore-btn").forEach((b) => b.addEventListener("click", (e) => { e.stopPropagation(); openNfCore(b); }));
nfPop.querySelectorAll("a[data-url]").forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); api.openExternal(a.dataset.url); }));
$("nfcoreImport").addEventListener("click", runNfImport);
$("nfcoreClose").addEventListener("click", () => { nfPop.hidden = true; });
$("nfcoreInput").addEventListener("keydown", (e) => {
  if (e.key === "Enter") { e.preventDefault(); runNfImport(); }
  if (e.key === "Escape") nfPop.hidden = true;
});
document.addEventListener("mousedown", (e) => { if (!nfPop.hidden && !nfBusy && !nfPop.contains(e.target) && !e.target.closest(".nfcore-btn")) nfPop.hidden = true; });
