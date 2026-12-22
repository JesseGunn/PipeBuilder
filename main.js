// PipeBuilder
// Copyright (c) 2026 Jesse Gunn. All rights reserved.
// Proprietary and confidential. Copying, modifying or distributing this file, in whole or in part,
// without the written permission of the copyright holder is prohibited. See LICENSE.txt.

const { app, BrowserWindow, dialog, ipcMain, shell, protocol, net, clipboard } = require("electron");
const { pathToFileURL } = require("url");

// pbview://project/<path>, pbview://channels/<path> and pbview://pipelines/<id>/<path> serve files to the
// image and HTML viewers. It must be registered before the app is ready.
protocol.registerSchemesAsPrivileged([
  { scheme: "pbview", privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } },
]);
const path = require("path");
const fs = require("fs/promises");

// Files and folders that make up a new Nextflow project.
const PROJECT_FILES = ["main.nf"];
const PROJECT_FOLDERS = ["modules", "bin", "data"];

// Allows tests to point the app at a throwaway settings folder.
if (process.env.PIPEBUILDER_USER_DATA) app.setPath("userData", process.env.PIPEBUILDER_USER_DATA);

// ---------- Demo edition ----------
// The demo has only the blocks used by the first pre-made pipeline (bacterial genome assembly), and
// making blocks is locked. It's turned on by "pipebuilderDemo": true in package.json (set by
// npm run dist:demo), by --demo on the command line (npm run start:demo) or by PIPEBUILDER_DEMO=1.
const PKG = require("./package.json");
const DEMO = !!PKG.pipebuilderDemo || process.argv.includes("--demo") || process.env.PIPEBUILDER_DEMO === "1";
const DEMO_PIPELINE = "bacterial_genome_assembly";
const COPYRIGHT = "Copyright © 2026 Jesse Gunn. All rights reserved.";
const APP_NAME = DEMO ? "PipeBuilder Demo" : "PipeBuilder";
// Module ids (e.g. "fastqc", "samtools/sort", "custom:map") the demo allows
const demoAllowed = DEMO ? (() => {
  try {
    const graph = JSON.parse(require("fs").readFileSync(path.join(__dirname, "pipelines", DEMO_PIPELINE, "pipeline.json"), "utf8"));
    return new Set(graph.blocks.map((b) => b.module));
  } catch { return new Set(); }
})() : null;

// Read once by the preload script (sync), so the page knows which edition it is before it draws anything
ipcMain.on("app:info", (event) => {
  event.returnValue = {
    demo: DEMO, allowed: demoAllowed ? [...demoAllowed] : null, name: APP_NAME, version: PKG.version, copyright: COPYRIGHT,
    // where Save to pre-made pipelines writes
    premadeDir: saveToBundled() ? bundledPipelinesRoot() : userPipelinesRoot(), premadeBundled: saveToBundled(),
  };
});
ipcMain.handle("app:about", (event) => dialog.showMessageBox(BrowserWindow.fromWebContents(event.sender), {
  type: "info",
  title: `About ${APP_NAME}`,
  message: `${APP_NAME} ${PKG.version}`,
  detail: [
    COPYRIGHT,
    "Proprietary software. Copying, modifying, reverse engineering or distributing PipeBuilder, in whole or in part, "
      + "without the written permission of the copyright holder is prohibited. See LICENSE.txt.",
    "Third-party components (Electron, marked, DOMPurify, mermaid) keep their own licences.",
    ...(DEMO ? ["Demo edition: only the blocks of the Bacterial genome assembly pipeline are included, and making blocks is locked."] : []),
  ].join("\n\n"),
}));

// ---------- Settings (remembers the last project) ----------
const settingsFile = () => path.join(app.getPath("userData"), "settings.json");
async function loadSettings() {
  try { return JSON.parse(await fs.readFile(settingsFile(), "utf8")); } catch { return {}; }
}
async function saveSettings(patch) {
  const settings = { ...(await loadSettings()), ...patch };
  await fs.mkdir(path.dirname(settingsFile()), { recursive: true });
  await fs.writeFile(settingsFile(), JSON.stringify(settings, null, 2));
}

// A folder counts as a Nextflow project if it has main.nf or nextflow.config.
async function isNextflowProject(dir) {
  for (const marker of ["main.nf", "nextflow.config"]) {
    if (await exists(path.join(dir, marker))) return true;
  }
  return false;
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1400,
    height: 860,
    minWidth: 900,
    minHeight: 500,
    title: APP_NAME,
    backgroundColor: "#1e1e1e",
    show: false,
    // Hide the native title bar and draw our own (VS Code style),
    // keeping the native minimize / maximize / close buttons.
    titleBarStyle: "hidden",
    titleBarOverlay: {
      color: "#3c3c3c",
      symbolColor: "#cccccc",
      height: 30,
    },
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  win.loadFile(path.join(__dirname, "index.html"));
  win.once("ready-to-show", () => win.show());

  // Links in rendered Markdown must never replace the app's page or open new Electron windows:
  // web links go to the user's own browser, everything else is ignored.
  const openWeb = (url) => { if (/^(https?:|mailto:)/i.test(url)) shell.openExternal(url); };
  win.webContents.on("will-navigate", (event, url) => {
    if (url !== win.webContents.getURL()) { event.preventDefault(); openWeb(url); }
  });
  win.webContents.setWindowOpenHandler(({ url }) => { openWeb(url); return { action: "deny" }; });
  // Web links clicked inside an HTML file shown in the viewer open in the browser too, not in the viewer
  win.webContents.on("will-frame-navigate", (event) => {
    if (!event.isMainFrame && /^(https?:|mailto:)/i.test(event.url)) { event.preventDefault(); openWeb(event.url); }
  });

  // The page blocks closing when the grid has unsaved changes or a run is going in a terminal; ask what to do.
  win.webContents.on("will-prevent-unload", (event) => {
    if (runner.terminalRunActive()) {
      const choice = dialog.showMessageBoxSync(win, {
        type: "warning",
        buttons: ["Close and stop the run", "Cancel"],
        defaultId: 1,
        cancelId: 1,
        title: "A pipeline is running",
        message: "A pipeline is running in the Terminal.",
        detail: "Closing PipeBuilder closes its terminals, which ends their ssh sessions and stops the run on the host. " +
          "For long runs, start tmux on the host first (tmux new -s nf) so they keep going after you disconnect.",
      });
      if (choice === 0) event.preventDefault(); // allow the close
      return;
    }
    const choice = dialog.showMessageBoxSync(win, {
      type: "warning",
      buttons: ["Close without saving", "Cancel"],
      defaultId: 1,
      cancelId: 1,
      title: "Unsaved changes",
      message: "There are unsaved changes (the pipeline on the grid or a script in bin/).",
      detail: "Use Save (Ctrl+S) in that tab to keep them, or close without saving.",
    });
    if (choice === 0) event.preventDefault(); // allow the close
  });
}

// ---------- IPC handlers ----------
// nf-core (or any GitHub) modules and pipelines -> blocks in the open project (see nfcore.js)
ipcMain.handle("nfcore:import", async (event, input) => {
  if (DEMO) return { ok: false, error: "Importing from nf-core is locked in the demo." };
  try {
    const res = await require("./nfcore").importSource(currentProject, input, {
      onProgress: (done, total) => { if (!event.sender.isDestroyed()) event.sender.send("nfcore:progress", { done, total }); },
    });
    return { ok: true, ...res };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

// Web links clicked in rendered Markdown open in the user's browser (http, https and mailto only)
ipcMain.handle("shell:openExternal", (_e, url) => {
  if (typeof url !== "string" || !/^(https?:|mailto:)/i.test(url)) return false;
  shell.openExternal(url);
  return true;
});


// Pick a file for a File block; starts in the open project's folder.
ipcMain.handle("dialog:chooseFile", async (event) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  const result = await dialog.showOpenDialog(win, {
    title: "Choose a file",
    defaultPath: currentProject || undefined,
    properties: ["openFile"],
  });
  return result.canceled ? null : result.filePaths[0];
});

ipcMain.handle("dialog:chooseFolder", async (event) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  const result = await dialog.showOpenDialog(win, {
    title: "Choose project location",
    properties: ["openDirectory", "createDirectory"],
  });
  return result.canceled ? null : result.filePaths[0];
});

const exists = (p) => fs.access(p).then(() => true, () => false);

ipcMain.handle("project:create", async (_event, { location, name, createSubfolder }) => {
  try {
    if (!location || !path.isAbsolute(location)) throw new Error("Choose a location for the project.");
    const stat = await fs.stat(location).catch(() => null);
    if (!stat || !stat.isDirectory()) throw new Error("The chosen location does not exist.");

    let target = location;
    if (createSubfolder) {
      if (!name || !/^[A-Za-z0-9._-]+$/.test(name) || name === "." || name === "..") {
        throw new Error("Project name may only contain letters, numbers, '.', '_' and '-'.");
      }
      target = path.join(location, name);
      if (await exists(target)) {
        const entries = await fs.readdir(target);
        if (entries.length > 0) throw new Error(`The folder "${name}" already exists and is not empty.`);
      }
    }

    // Never overwrite anything that is already there.
    const clashes = [];
    for (const item of [...PROJECT_FILES, ...PROJECT_FOLDERS]) {
      if (await exists(path.join(target, item))) clashes.push(item);
    }
    if (clashes.length) throw new Error(`Already exists in that folder: ${clashes.join(", ")}`);

    await fs.mkdir(target, { recursive: true });
    for (const file of PROJECT_FILES) await fs.writeFile(path.join(target, file), "", { flag: "wx" });
    for (const folder of PROJECT_FOLDERS) await fs.mkdir(path.join(target, folder));

    await saveSettings({ lastProject: target });
    currentProject = target;
    return { ok: true, path: target, name: path.basename(target), tree: await readTree(target) };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

ipcMain.handle("project:open", async (event) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  const result = await dialog.showOpenDialog(win, { title: "Open project", properties: ["openDirectory"] });
  if (result.canceled) return null;
  const dir = result.filePaths[0];
  const isNextflow = await isNextflowProject(dir);
  if (isNextflow) await saveSettings({ lastProject: dir });
  currentProject = dir;
  return { path: dir, name: path.basename(dir), tree: await readTree(dir), isNextflow };
});

// The last Nextflow project, if it still exists; otherwise null.
ipcMain.handle("project:getLast", async () => {
  const { lastProject } = await loadSettings();
  if (!lastProject || !(await isNextflowProject(lastProject))) return null;
  currentProject = lastProject;
  return { path: lastProject, name: path.basename(lastProject), tree: await readTree(lastProject) };
});

// ---------- Reading files for tabs ----------
// Only files inside the open project or the bundled pre-modules can be read.
let currentProject = null;
const MAX_PREVIEW_BYTES = 2 * 1024 * 1024;

// Notebooks hold their plots inside the file, so they're allowed to be much bigger
const NOTEBOOK_MAX_BYTES = 50 * 1024 * 1024;
const textLimit = (full) => (/\.ipynb$/i.test(full) ? NOTEBOOK_MAX_BYTES : MAX_PREVIEW_BYTES);
const limitText = (full) => `${Math.round(textLimit(full) / 1024 / 1024)} MB`;

async function readTextFile(full) {
  const stat = await fs.stat(full);
  if (!stat.isFile()) throw new Error("Not a file.");
  if (stat.size > textLimit(full)) throw new Error(`File is too large to show as text (over ${limitText(full)}).`);
  const buf = await fs.readFile(full);
  if (buf.includes(0)) throw new Error("This is a binary file and can't be shown as text.");
  return buf.toString("utf8");
}

ipcMain.handle("project:readFile", async (_event, relPath) => {
  try {
    if (!currentProject) throw new Error("No project is open.");
    const root = path.resolve(currentProject);
    const full = path.resolve(root, String(relPath));
    if (!full.startsWith(root + path.sep)) throw new Error("That file is outside the project.");
    return { ok: true, content: await readTextFile(full), path: full };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

// Save a text file opened from the Explorer. Only existing files inside the open project can be written.
ipcMain.handle("project:writeFile", async (_event, relPath, content) => {
  try {
    if (!currentProject) throw new Error("No project is open.");
    const root = path.resolve(currentProject);
    const full = path.resolve(root, String(relPath));
    if (!full.startsWith(root + path.sep)) throw new Error("That file is outside the project.");
    const stat = await fs.stat(full).catch(() => null);
    if (!stat || !stat.isFile()) throw new Error("The file no longer exists.");
    const text = String(content ?? "");
    if (Buffer.byteLength(text) > textLimit(full)) throw new Error(`The file is too large to save from here (over ${limitText(full)}).`);
    await fs.writeFile(full, text);
    return { ok: true, path: full };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

// Open a project file in the program Windows uses for it (e.g. an HTML report in the browser)
// Windows' default action for scripts is often to RUN them (.py, .sh, .bat…), so "Open outside" opens
// those (and files with no extension, like many bin/ scripts) in a text editor instead: VS Code if it's
// installed, otherwise Notepad. Programs are never started.
const OPENS_BY_RUNNING = new Set([".py", ".pyw", ".sh", ".bash", ".zsh", ".bat", ".cmd", ".ps1", ".psm1", ".js", ".mjs",
  ".cjs", ".vbs", ".vbe", ".jse", ".wsf", ".wsh", ".pl", ".rb", ".php", ".hta", ".reg", ".nf"]);
const NEVER_OPEN = new Set([".exe", ".com", ".msi", ".scr", ".lnk", ".cpl", ".jar", ".pif", ".appx", ".msix"]);
async function textEditor() {
  const candidates = [
    process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, "Programs", "Microsoft VS Code", "Code.exe"),
    process.env.ProgramFiles && path.join(process.env.ProgramFiles, "Microsoft VS Code", "Code.exe"),
  ].filter(Boolean);
  for (const c of candidates) if (await exists(c)) return { exe: c, name: "VS Code" };
  return { exe: path.join(process.env.SystemRoot || "C:\\Windows", "notepad.exe"), name: "Notepad" };
}
async function openOutside(full) {
  const ext = path.extname(full).toLowerCase();
  const isDir = (await fs.stat(full)).isDirectory();
  if (!isDir && NEVER_OPEN.has(ext)) throw new Error("PipeBuilder doesn't start programs. Use Reveal in File Explorer instead.");
  if (!isDir && (OPENS_BY_RUNNING.has(ext) || !ext)) {
    const editor = await textEditor();
    const child = require("child_process").spawn(editor.exe, [full], { detached: true, stdio: "ignore", windowsHide: false });
    await new Promise((resolve, reject) => { child.once("spawn", resolve); child.once("error", reject); });
    child.unref();
    return { ok: true, editor: editor.name };
  }
  const error = await shell.openPath(full);
  return error ? { ok: false, error } : { ok: true };
}

ipcMain.handle("project:openOutside", async (_event, relPath) => {
  try {
    if (!currentProject) throw new Error("No project is open.");
    const root = path.resolve(currentProject);
    const full = path.resolve(root, String(relPath));
    if (!full.startsWith(root + path.sep)) throw new Error("That file is outside the project.");
    return await openOutside(full);
  } catch (err) {
    return { ok: false, error: err.message };
  }
});
// Files served to the image and HTML viewers (pbview://). Only the open project and the bundled
// libraries can be reached; anything else is a 404.
const VIEW_TYPES = {
  ".html": "text/html; charset=utf-8", ".htm": "text/html; charset=utf-8", ".svg": "image/svg+xml",
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif", ".webp": "image/webp",
  ".bmp": "image/bmp", ".ico": "image/x-icon", ".css": "text/css", ".js": "text/javascript", ".json": "application/json",
  ".txt": "text/plain; charset=utf-8", ".pdf": "application/pdf",
};
async function viewFilePath(url) {
  const u = new URL(url);
  const parts = u.pathname.split("/").filter(Boolean).map((p) => decodeURIComponent(p));
  let root;
  if (u.hostname === "project") root = currentProject;
  else if (u.hostname === "channels") root = path.join(__dirname, "channels");
  else if (u.hostname === "pipelines") root = parts.length ? await pipelineDir(path.basename(parts.shift())) : null;
  if (!root || !parts.length) return null;
  root = path.resolve(root);
  const full = path.resolve(root, ...parts);
  return full.startsWith(root + path.sep) ? full : null;
}
async function serveViewFile(request) {
  const full = await viewFilePath(request.url).catch(() => null);
  const stat = full && await fs.stat(full).catch(() => null);
  if (!stat?.isFile()) return new Response("Not found", { status: 404 });
  const res = await net.fetch(pathToFileURL(full).toString());
  const type = VIEW_TYPES[path.extname(full).toLowerCase()] || res.headers.get("content-type") || "application/octet-stream";
  return new Response(res.body, { status: res.status, headers: { "content-type": type, "cache-control": "no-store" } });
}

// Bundled library files: channels/<category>/<module>/<file> or pipelines/<pipeline>/<file>.
// Every path part is reduced to a plain name, so nothing outside those folders can be read.
ipcMain.handle("library:readFile", async (_event, library, parts) => {
  try {
    if (!["channels", "pipelines"].includes(library)) throw new Error("Unknown library.");
    const safe = (Array.isArray(parts) ? parts : []).map((p) => path.basename(String(p)));
    if (!safe.length || safe.some((p) => !p || p === "." || p === "..")) throw new Error("Bad path.");
    if (library === "pipelines") {
      const dir = await pipelineDir(safe[0]);
      if (!dir) throw new Error("That pipeline doesn't exist.");
      return { ok: true, content: await readTextFile(path.join(dir, ...safe.slice(1))) };
    }
    return { ok: true, content: await readTextFile(path.join(__dirname, library, ...safe)) };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

// Channels ship with the app: channels/<category>/<module>/, each module holding
// description.md and main.nf. Categories group modules by what they're used for.
// The description.md format is in blockformat.js.
const { parseDescription } = require("./blockformat");

const subdirs = async (dir) => (await fs.readdir(dir, { withFileTypes: true }).catch(() => []))
  .filter((e) => e.isDirectory()).map((e) => e.name).sort((a, b) => a.localeCompare(b));

// Layout: channels/<category>/<module>/ for single tools, or channels/<category>/<package>/<module>/ for
// tools with several commands (e.g. deeptools/bamcoverage). A folder holding description.md or main.nf is a
// module; any other folder is a package. Module ids are "<package>/<module>" (or just "<module>").
// [{ category, modules: [{ id, name, package, category, path, label, files, script, inputs, outputs, parameters, errors }] }]
async function readModule(dir) {
  const files = (await fs.readdir(dir)).sort();
  // Windows line ends (e.g. from a git checkout with core.autocrlf) would break the bash in scripts on Linux hosts
  const lf = (s) => (s === null ? null : s.replace(/\r\n?/g, "\n"));
  const description = lf(await fs.readFile(path.join(dir, "description.md"), "utf8").catch(() => null));
  const script = lf(await fs.readFile(path.join(dir, "main.nf"), "utf8").catch(() => null));
  const info = parseDescription(description || "");
  if (description === null) info.errors = ["description.md is missing"];
  if (script === null) info.errors.push("main.nf is missing");
  return { files, script: script || "", ...info };
}
const isModuleDir = async (dir) => {
  for (const f of ["description.md", "main.nf"]) if (await exists(path.join(dir, f))) return true;
  return false;
};

ipcMain.handle("channels:list", async () => {
  const root = path.join(__dirname, "channels");
  const categories = [];
  for (const category of await subdirs(root)) {
    const modules = [];
    for (const entry of await subdirs(path.join(root, category))) {
      const dir = path.join(root, category, entry);
      if (await isModuleDir(dir)) {
        const m = await readModule(dir);
        modules.push({ ...m, id: entry, name: entry, package: null, category, path: [category, entry], label: m.label || entry });
        continue;
      }
      for (const name of await subdirs(dir)) {
        const m = await readModule(path.join(dir, name));
        const id = `${entry}/${name}`;
        modules.push({ ...m, id, name, package: entry, category, path: [category, entry, name], label: m.label || id });
      }
    }
    const shown = DEMO ? modules.filter((m) => demoAllowed.has(m.id)) : modules;
    if (shown.length) categories.push({ category, modules: shown });
  }
  return categories;
});

// ---------- Project blocks: blocks the user makes, saved in the open project ----------
// <project>/blocks/<category>/<name>/ holds main.nf and description.md (same format as channels/) plus
// block.json, the form they were made with. Ids are "project:<name>", so names are unique per project.
const BLOCK_NAME_RE = /^[a-z0-9][a-z0-9_-]{0,63}$/;
const CATEGORY_RE = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;
const BLOCK_FILES = ["main.nf", "description.md", "block.json"];
const projectBlocksRoot = () => (currentProject ? path.join(currentProject, "blocks") : null);

ipcMain.handle("projectBlocks:list", async () => {
  const root = projectBlocksRoot();
  if (!root || DEMO) return []; // the demo has no blocks of its own
  const blocks = [];
  for (const category of await subdirs(root)) {
    for (const name of await subdirs(path.join(root, category))) {
      const dir = path.join(root, category, name);
      if (!(await isModuleDir(dir))) continue;
      const m = await readModule(dir);
      const form = JSON.parse(await fs.readFile(path.join(dir, "block.json"), "utf8").catch(() => "null"));
      blocks.push({
        ...m, id: `project:${name}`, name, package: null, category, project: true, form,
        path: [category, name], dir: `blocks/${category}/${name}`, label: m.label || name,
      });
    }
  }
  return blocks;
});

// Write a project block. previous: { category, name } when editing (the old folder is moved if renamed).
ipcMain.handle("projectBlocks:save", async (_event, { category, name, previous, files }) => {
  if (DEMO) return { ok: false, error: "Making blocks is locked in the demo." };
  try {
    const root = projectBlocksRoot();
    if (!root) throw new Error("Open a project first: blocks are saved in the project folder.");
    if (!CATEGORY_RE.test(category || "")) throw new Error("Choose a folder for the block.");
    if (!BLOCK_NAME_RE.test(name || "")) throw new Error("The block's id may only use lowercase letters, numbers, '_' and '-'.");
    for (const f of Object.keys(files || {})) if (!BLOCK_FILES.includes(f)) throw new Error(`Unexpected file ${f}.`);
    const dir = path.join(root, category, name);
    const prevDir = previous && BLOCK_NAME_RE.test(previous.name || "") && CATEGORY_RE.test(previous.category || "")
      ? path.join(root, previous.category, previous.name) : null;
    // Another block with this name (in any folder) would get the same id
    for (const c of await subdirs(root)) {
      const other = path.join(root, c, name);
      if (other !== prevDir && await exists(other)) throw new Error(`There is already a block called "${name}" (in blocks/${c}/).`);
    }
    await fs.mkdir(dir, { recursive: true });
    for (const [f, content] of Object.entries(files)) await fs.writeFile(path.join(dir, f), String(content));
    if (prevDir && prevDir !== dir && await exists(prevDir)) {
      for (const f of BLOCK_FILES) await fs.rm(path.join(prevDir, f), { force: true });
      await fs.rmdir(prevDir).catch(() => {}); // only if nothing else is in it
    }
    return { ok: true, dir: `blocks/${category}/${name}` };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

// Move a project block's folder to the Recycle Bin (it can be restored from there).
ipcMain.handle("projectBlocks:delete", async (_event, { category, name }) => {
  try {
    const root = projectBlocksRoot();
    if (!root || !CATEGORY_RE.test(category || "") || !BLOCK_NAME_RE.test(name || "")) throw new Error("Unknown block.");
    await shell.trashItem(path.join(root, category, name));
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

// ---------- Bins: scripts in <project>/bin/ ----------
// Nextflow puts the bin/ folder next to main.nf on the PATH of every process, so a block can run
// a script there by its name (e.g. `circos_plot.py --gff genome.gff ...`).
const BIN_NAME_RE = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/;
const BIN_MAX = 2 * 1024 * 1024;
function binFile(name) {
  if (!currentProject) throw new Error("Open a project first: scripts are saved in its bin/ folder.");
  if (!BIN_NAME_RE.test(name || "") || name.includes("..")) throw new Error("File names use letters, numbers, '_', '-' and '.'.");
  return path.join(currentProject, "bin", name);
}

ipcMain.handle("bins:list", async () => {
  if (!currentProject) return [];
  const dir = path.join(currentProject, "bin");
  const entries = await fs.readdir(dir, { withFileTypes: true }).catch(() => []);
  const out = [];
  for (const e of entries) {
    if (!e.isFile() || !BIN_NAME_RE.test(e.name) || e.name === ".gitkeep") continue;
    const file = path.join(dir, e.name);
    const { size } = await fs.stat(file);
    // The start of the file is enough for the description shown in the list
    const head = size > BIN_MAX ? "" : (await fs.readFile(file, "utf8")).slice(0, 4000);
    out.push({ name: e.name, size, head });
  }
  return out.sort((a, b) => a.name.localeCompare(b.name));
});

ipcMain.handle("bins:read", async (_event, name) => {
  try {
    const file = binFile(name);
    const { size } = await fs.stat(file);
    if (size > BIN_MAX) throw new Error("This file is too large to edit here.");
    return { ok: true, content: await fs.readFile(file, "utf8"), path: file };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

// create: true refuses to replace a file that's already there
ipcMain.handle("bins:write", async (_event, { name, content, create }) => {
  try {
    const file = binFile(name);
    if (create && await exists(file)) throw new Error(`bin/${name} already exists.`);
    // Linux reads "#!/usr/bin/env python3\r" as a program called "python3\r": always save with \n line ends
    const text = String(content ?? "").replace(/\r\n?/g, "\n");
    if (text.length > BIN_MAX) throw new Error("The script is too large.");
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(file, text);
    await fs.chmod(file, 0o755).catch(() => {}); // executable, so Nextflow can run it by name
    return { ok: true, path: file };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

ipcMain.handle("bins:delete", async (_event, name) => {
  try {
    await shell.trashItem(binFile(name));
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

// Check a Python script for syntax errors with the Python installed on this computer (nothing is run)
const PY_CHECK = "import ast,sys,json\nsrc=sys.stdin.buffer.read().decode('utf-8','replace')\ntry:\n ast.parse(src)\n print(json.dumps({'ok':True}))\nexcept SyntaxError as e:\n print(json.dumps({'ok':False,'line':e.lineno,'col':e.offset,'msg':e.msg}))\n";
ipcMain.handle("bins:check", async (_event, content) => {
  const { spawn } = require("child_process");
  const tryPython = (cmd) => new Promise((resolve) => {
    let out = "", done = false;
    const finish = (v) => { if (!done) { done = true; resolve(v); } };
    let child;
    try { child = spawn(cmd, ["-I", "-c", PY_CHECK], { windowsHide: true }); } catch { return finish(null); }
    const timer = setTimeout(() => { child.kill(); finish({ ok: false, msg: "Python took too long to answer." }); }, 15000);
    child.on("error", () => { clearTimeout(timer); finish(null); }); // not installed
    child.stdout.on("data", (d) => { out += d; });
    child.on("close", () => {
      clearTimeout(timer);
      try { finish(JSON.parse(out.trim().split("\n").pop())); } catch { finish(null); }
    });
    child.stdin.end(String(content ?? ""), "utf8");
  });
  for (const cmd of ["python", "py", "python3"]) {
    const res = await tryPython(cmd);
    if (res) return { available: true, ...res };
  }
  return { available: false };
});

// Latest Bioconda / conda-forge version of a package and its container image.
// spec: "samtools", "bioconda::samtools" or "bioconda::samtools=1.21" (a given version is kept).
ipcMain.handle("software:lookup", async (_event, spec) => {
  try {
    const m = String(spec || "").trim().match(/^(?:([\w-]+)::)?([A-Za-z0-9_.-]+)(?:=+([\w.]+))?$/);
    if (!m) throw new Error('Write a package name, e.g. "samtools" or "bioconda::samtools=1.21".');
    let [, channel, pkg, version] = m;
    const getJson = async (url) => {
      const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
      return res.ok ? res.json() : null;
    };
    let info = null;
    for (const ch of channel ? [channel] : ["bioconda", "conda-forge"]) {
      info = await getJson(`https://api.anaconda.org/package/${ch}/${encodeURIComponent(pkg)}`);
      if (info) { channel = ch; break; }
    }
    if (!info) throw new Error(`No package called "${pkg}" on Bioconda or conda-forge.`);
    if (version && !info.versions.includes(version)) throw new Error(`${pkg} has no version ${version}. Latest: ${info.latest_version}.`);
    version = version || info.latest_version;
    // BioContainers builds an image for every Bioconda package version
    let container = "";
    if (channel === "bioconda") {
      const tags = await getJson(`https://quay.io/api/v1/repository/biocontainers/${encodeURIComponent(pkg)}/tag/?limit=100&onlyActiveTags=true&filter_tag_name=like:${encodeURIComponent(version)}--`);
      const names = (tags?.tags || []).map((t) => t.name).filter((t) => t.startsWith(`${version}--`)).sort();
      const plain = names.filter((t) => !/-(amd64|arm64)$/.test(t));
      const best = (plain.length ? plain : names).pop();
      if (best) container = `quay.io/biocontainers/${pkg}:${best}`;
    }
    return { ok: true, conda: `${channel}::${pkg}=${version}`, container, summary: info.summary || "", homepage: info.home || "" };
  } catch (err) {
    return { ok: false, error: err.name === "TimeoutError" ? "The package search timed out. Check the internet connection." : err.message };
  }
});

// Pre-made pipelines: pipelines/<name>/ with README.md (required) and pipeline.json (the block layout).
// They come from two places:
//  - the app's own pipelines/ folder (shipped with every build). Running from source (npm start),
//    Save to pre-made pipelines writes here, so the pipeline ships with the next build.
//  - <userData>/pipelines/, for pipelines saved in an installed copy (the app folder is read-only
//    there) and always in the demo.
// [{ id, title, summary, files, graph, errors, saved }]   saved: true for the second kind
const bundledPipelinesRoot = () => path.join(__dirname, "pipelines");
const userPipelinesRoot = () => path.join(app.getPath("userData"), "pipelines");
const saveToBundled = () => !app.isPackaged && !DEMO;
const PIPELINE_ID_RE = /^[a-z0-9][a-z0-9_-]{0,63}$/;
const PIPELINE_FILE_RE = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,99}$/;

async function readPipelineDir(dir, id, saved) {
  const files = (await fs.readdir(dir)).sort();
  const errors = [];
  const readme = await fs.readFile(path.join(dir, "README.md"), "utf8").catch(() => null);
  if (readme === null) errors.push("README.md is missing");
  let graph = null;
  try {
    graph = JSON.parse(await fs.readFile(path.join(dir, "pipeline.json"), "utf8"));
    if (!Array.isArray(graph.blocks) || !Array.isArray(graph.connections)) throw new Error("needs \"blocks\" and \"connections\" lists");
  } catch (err) {
    errors.push(`pipeline.json: ${err.code === "ENOENT" ? "missing" : err.message}`);
    graph = null;
  }
  if (DEMO && graph) {
    const locked = [...new Set(graph.blocks.map((b) => b.module).filter((m) => !demoAllowed.has(m)))];
    if (locked.length) errors.push(`uses blocks that aren't in the demo: ${locked.join(", ")}`);
  }
  const heading = readme?.match(/^#\s+(.+)$/m);
  const summary = readme?.split(/\r?\n/).find((l) => l.trim() && !l.startsWith("#")) || "";
  return { id, title: heading ? heading[1].trim() : id, summary: summary.trim(), files, graph, errors, saved };
}

ipcMain.handle("pipelines:list", async () => {
  const pipelines = [];
  for (const id of await subdirs(bundledPipelinesRoot())) {
    if (DEMO && id !== DEMO_PIPELINE) continue;
    pipelines.push(await readPipelineDir(path.join(bundledPipelinesRoot(), id), id, false));
  }
  const taken = new Set(pipelines.map((p) => p.id));
  for (const id of await subdirs(userPipelinesRoot()).catch(() => [])) {
    if (taken.has(id)) continue;
    pipelines.push(await readPipelineDir(path.join(userPipelinesRoot(), id), id, true));
  }
  return pipelines;
});

// The folder a pipeline id lives in (saved pipelines first), or null
async function pipelineDir(id) {
  for (const root of [userPipelinesRoot(), bundledPipelinesRoot()]) {
    if (root === bundledPipelinesRoot() && DEMO && id !== DEMO_PIPELINE) continue;
    const dir = path.join(root, id);
    if (await exists(dir)) return dir;
  }
  return null;
}

// Save the grid as a pre-made pipeline. files: { "README.md": ..., "pipeline.json": ..., stub files }.
// Returns { exists: true, where } without writing when the name is taken and overwrite isn't set.
ipcMain.handle("pipelines:save", async (_event, { id, files, overwrite }) => {
  try {
    if (!PIPELINE_ID_RE.test(id || "")) throw new Error("The name may only use lowercase letters, numbers, '_' and '-'.");
    const names = Object.keys(files || {});
    if (!names.includes("README.md") || !names.includes("pipeline.json")) throw new Error("README.md and pipeline.json are needed.");
    for (const f of names) if (!PIPELINE_FILE_RE.test(f) || f.includes("..")) throw new Error(`Bad file name ${f}.`);
    const root = saveToBundled() ? bundledPipelinesRoot() : userPipelinesRoot();
    if (root === userPipelinesRoot() && (await exists(path.join(bundledPipelinesRoot(), id))))
      throw new Error(`"${id}" is the name of a pipeline that comes with PipeBuilder. Choose another name.`);
    const dir = path.join(root, id);
    if (await exists(dir)) {
      if (!overwrite) return { ok: false, exists: true, where: dir };
      await shell.trashItem(dir); // the old version goes to the Recycle Bin
    }
    await fs.mkdir(dir, { recursive: true });
    for (const [f, content] of Object.entries(files)) await fs.writeFile(path.join(dir, f), String(content).replace(/\r\n?/g, "\n"));
    return { ok: true, path: dir, bundled: root === bundledPipelinesRoot() };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

// Only pipelines saved in <userData>/pipelines can be deleted from the app (to the Recycle Bin)
ipcMain.handle("pipelines:delete", async (_event, id) => {
  try {
    if (!PIPELINE_ID_RE.test(id || "")) throw new Error("Bad pipeline name.");
    const dir = path.join(userPipelinesRoot(), id);
    if (!(await exists(dir))) throw new Error("Only pipelines you saved can be deleted here.");
    await shell.trashItem(dir);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

// Reads a folder into { name, path, type, children } nodes, folders first.
// "path" is relative to the project root, using "/".
async function readTree(dir, depth = 0, rel = "") {
  if (depth > 6) return [];
  const entries = await fs.readdir(dir, { withFileTypes: true });
  entries.sort((a, b) => (b.isDirectory() - a.isDirectory()) || a.name.localeCompare(b.name));
  const nodes = [];
  for (const e of entries) {
    const relPath = rel ? `${rel}/${e.name}` : e.name;
    if (e.isDirectory()) {
      if (e.name === "node_modules" || e.name === ".git") continue;
      nodes.push({ name: e.name, path: relPath, type: "folder", children: await readTree(path.join(dir, e.name), depth + 1, relPath) });
    } else {
      nodes.push({ name: e.name, path: relPath, type: "file" });
    }
  }
  return nodes;
}

// ---------- App lifecycle ----------

// Docker connection and stub runs (see runner.js)
// The Terminal panel (see terminal.js): a PowerShell that starts in the open project's folder
const terminals = require("./terminal").register(ipcMain, () => currentProject);
// Remote runs are typed into a terminal the user has logged in to, so runner.js gets access to them
const runner = require("./runner").register(ipcMain, { shell, dialog, BrowserWindow, terminalSession: terminals.session }, () => currentProject);

// ---------- Adding files to the project ----------
// Copy files or folders (dropped from File Explorer, or picked with Add files…) into a folder of the open
// project. destRel is relative to the project root ("" for the root). Names already in the folder:
// ask once whether to replace them or keep both (the copy gets " (2)" etc.).
async function copyIntoProject(win, destRel, sources) {
  if (!currentProject) throw new Error("No project is open.");
  const root = path.resolve(currentProject);
  const dest = path.resolve(root, String(destRel || ""));
  if (dest !== root && !dest.startsWith(root + path.sep)) throw new Error("That folder is outside the project.");
  const stat = await fs.stat(dest).catch(() => null);
  if (!stat || !stat.isDirectory()) throw new Error("That folder no longer exists.");
  const list = [...new Set((sources || []).filter((s) => typeof s === "string" && path.isAbsolute(s)))];
  if (!list.length) throw new Error("Only files and folders from your computer can be added.");

  const jobs = [];
  for (const src of list) {
    const s = path.resolve(src);
    if (dest === s || dest.startsWith(s + path.sep)) throw new Error(`Can't copy ${path.basename(s)} into itself.`);
    if (path.dirname(s) === dest) continue; // already in this folder
    jobs.push({ src: s, target: path.join(dest, path.basename(s)) });
  }
  const conflicts = [];
  for (const j of jobs) if (await exists(j.target)) conflicts.push(path.basename(j.target));
  let mode = "replace";
  if (conflicts.length) {
    const shown = conflicts.slice(0, 5).join("\n") + (conflicts.length > 5 ? `\n…and ${conflicts.length - 5} more` : "");
    const { response } = await dialog.showMessageBox(win, {
      type: "question",
      buttons: ["Replace", "Keep both", "Cancel"],
      defaultId: 1,
      cancelId: 2,
      title: "Files already exist",
      message: `${conflicts.length === 1 ? "A file with this name is" : `${conflicts.length} files with these names are`} already in ${destRel || path.basename(root)}:`,
      detail: shown,
    });
    if (response === 2) return { ok: true, added: 0, cancelled: true };
    mode = response === 0 ? "replace" : "keep";
  }
  let added = 0;
  for (const j of jobs) {
    let target = j.target;
    if (mode === "keep" && await exists(target)) {
      const ext = path.extname(target), base = target.slice(0, target.length - ext.length);
      let n = 2;
      while (await exists(`${base} (${n})${ext}`)) n++;
      target = `${base} (${n})${ext}`;
    } else if (await exists(target)) {
      await fs.rm(target, { recursive: true, force: true });
    }
    await fs.cp(j.src, target, { recursive: true, errorOnExist: false });
    added++;
  }
  return { ok: true, added };
}

ipcMain.handle("project:addFiles", async (event, destRel, sources) => {
  try {
    return await copyIntoProject(BrowserWindow.fromWebContents(event.sender), destRel, sources);
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

// Add files… : pick files in a dialog, then copy them into destRel
ipcMain.handle("project:chooseAndAddFiles", async (event, destRel) => {
  try {
    const win = BrowserWindow.fromWebContents(event.sender);
    const result = await dialog.showOpenDialog(win, {
      title: `Add files to ${destRel || (currentProject ? path.basename(currentProject) : "the project")}`,
      properties: ["openFile", "multiSelections"],
    });
    if (result.canceled || !result.filePaths.length) return { ok: true, added: 0, cancelled: true };
    return await copyIntoProject(win, destRel, result.filePaths);
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

// Make file: a new file (with starter text) or folder in a project folder. name may hold "/" to make
// folders on the way (e.g. "scripts/plot.R"). An existing file is never overwritten.
const BAD_NAME = /[<>:"\\|?*\x00-\x1f]/;
const RESERVED = /^(con|prn|aux|nul|com\d|lpt\d)(\..*)?$/i;
function checkName(p) {
  if (!p) throw new Error("Type a name.");
  if (p === "." || p === "..") throw new Error("A name can't be . or ..");
  if (BAD_NAME.test(p) || p.includes("/")) throw new Error('A name can\'t contain < > : " / \\ | ? *');
  if (/[. ]$/.test(p)) throw new Error("A name can't end with a dot or a space.");
  if (RESERVED.test(p)) throw new Error(`${p} is a name Windows keeps for itself.`);
}
ipcMain.handle("project:makeFile", async (_event, destRel, name, content, isFolder) => {
  try {
    if (!currentProject) throw new Error("No project is open.");
    const parts = String(name || "").trim().split("/").map((p) => p.trim());
    if (!parts.length || parts.some((p) => !p)) throw new Error("Type a name.");
    parts.forEach(checkName);
    const root = path.resolve(currentProject);
    const dest = path.resolve(root, String(destRel || ""));
    if (dest !== root && !dest.startsWith(root + path.sep)) throw new Error("That folder is outside the project.");
    const full = path.resolve(dest, ...parts);
    if (!full.startsWith(root + path.sep)) throw new Error("That's outside the project.");
    if (await exists(full)) throw new Error(`${parts.join("/")} already exists here.`);
    if (isFolder) await fs.mkdir(full, { recursive: true });
    else {
      await fs.mkdir(path.dirname(full), { recursive: true });
      await fs.writeFile(full, String(content ?? ""), { flag: "wx" });
    }
    return { ok: true, path: path.relative(root, full).split(path.sep).join("/") };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

// ---------- Explorer right-click actions: rename, delete, cut/copy/paste, duplicate, reveal ----------
// Paths are relative to the project ("/" separated). Nothing outside the project can be touched,
// and the project folder itself can't be renamed, moved or deleted.
function projectItem(rel, allowRoot = false) {
  if (!currentProject) throw new Error("No project is open.");
  const root = path.resolve(currentProject);
  const full = path.resolve(root, String(rel || ""));
  if (full === root ? !allowRoot : !full.startsWith(root + path.sep)) throw new Error("That's outside the project.");
  return { root, full, rel: (r) => path.relative(root, r).split(path.sep).join("/") };
}
// "plot.R" -> "plot copy.R", "plot copy 2.R" …
async function copyName(dir, name) {
  const ext = path.extname(name), base = name.slice(0, name.length - ext.length) || name;
  const e = base === name ? "" : ext;
  let candidate = `${base} copy${e}`;
  for (let n = 2; await exists(path.join(dir, candidate)); n++) candidate = `${base} copy ${n}${e}`;
  return candidate;
}
const handle = (channel, fn) => ipcMain.handle(channel, async (event, ...args) => {
  try { return await fn(event, ...args); } catch (err) { return { ok: false, error: err.message }; }
});

handle("project:rename", async (_e, rel, newName) => {
  const { full, rel: toRel } = projectItem(rel);
  const name = String(newName || "").trim();
  checkName(name);
  if (!(await exists(full))) throw new Error("It no longer exists.");
  const target = path.join(path.dirname(full), name);
  if (target === full) return { ok: true, path: toRel(full), unchanged: true };
  // A change of case only (plot.r -> plot.R) is the same file on Windows: allow it
  if (target.toLowerCase() !== full.toLowerCase() && await exists(target)) throw new Error(`${name} already exists here.`);
  await fs.rename(full, target);
  return { ok: true, path: toRel(target) };
});

handle("project:trash", async (_e, rel) => {
  const { full } = projectItem(rel);
  if (!(await exists(full))) throw new Error("It no longer exists.");
  await shell.trashItem(full);
  return { ok: true };
});

// Paste: copy or move srcRel into the folder destRel ("" = project root)
handle("project:paste", async (_e, srcRel, destRel, mode) => {
  const { full: src, rel: toRel } = projectItem(srcRel);
  const { full: dest } = projectItem(destRel, true);
  if (!(await exists(src))) throw new Error(`${path.basename(src)} no longer exists.`);
  const destStat = await fs.stat(dest).catch(() => null);
  if (!destStat?.isDirectory()) throw new Error("That folder no longer exists.");
  if (dest === src || dest.startsWith(src + path.sep)) throw new Error(`Can't put ${path.basename(src)} inside itself.`);
  if (mode === "move") {
    if (path.dirname(src) === dest) return { ok: true, path: toRel(src), unchanged: true };
    const target = path.join(dest, path.basename(src));
    if (await exists(target)) throw new Error(`${path.basename(src)} already exists in ${toRel(dest) || "the project folder"}. Rename one of them first.`);
    try { await fs.rename(src, target); } catch (err) {
      if (err.code !== "EXDEV") throw err;
      await fs.cp(src, target, { recursive: true }); // another drive: copy, then remove
      await fs.rm(src, { recursive: true, force: true });
    }
    return { ok: true, path: toRel(target) };
  }
  let name = path.basename(src);
  if (await exists(path.join(dest, name))) name = await copyName(dest, name);
  const target = path.join(dest, name);
  await fs.cp(src, target, { recursive: true, errorOnExist: true, force: false });
  return { ok: true, path: toRel(target) };
});

handle("project:reveal", async (_e, rel) => {
  const { full, root } = projectItem(rel, true);
  if (full === root) { await shell.openPath(root); return { ok: true }; }
  shell.showItemInFolder(full);
  return { ok: true };
});

handle("app:copyText", async (_e, text) => {
  clipboard.writeText(String(text ?? ""));
  return { ok: true };
});

// Re-read the open project's files (e.g. after a run wrote main.nf and modules/)
ipcMain.handle("project:refresh", async () =>
  currentProject ? { path: currentProject, name: path.basename(currentProject), tree: await readTree(currentProject) } : null);

// ---------- Saving the grid ----------
// The pipeline on the grid is saved as pipebuilder.json in the open project (or wherever Save As puts it),
// so it can be reopened later even if it's unfinished.
const PIPELINE_FILE = "pipebuilder.json";
const jsonFilters = [{ name: "PipeBuilder pipeline", extensions: ["json"] }];

// data: the serialized grid; target: a path saved to before, or null. saveAs: always ask where.
ipcMain.handle("pipeline:save", async (event, data, target, saveAs) => {
  try {
    let file = !saveAs && (target || (currentProject && path.join(currentProject, PIPELINE_FILE)));
    if (!file) {
      const res = await dialog.showSaveDialog(BrowserWindow.fromWebContents(event.sender), {
        title: "Save pipeline",
        defaultPath: path.join(currentProject || app.getPath("documents"), PIPELINE_FILE),
        filters: jsonFilters,
      });
      if (res.canceled) return { ok: false, canceled: true };
      file = res.filePath;
    }
    await fs.writeFile(file, JSON.stringify(data, null, 2));
    return { ok: true, path: file };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

// specifications.md in the open project (the app fills in its diagram and tables; see app.js).
// Only this one file can be written, and only inside the open project.
const SPEC_FILE = "specifications.md";
ipcMain.handle("spec:read", async () => {
  if (!currentProject) return null;
  const file = path.join(currentProject, SPEC_FILE);
  const content = await fs.readFile(file, "utf8").catch(() => null);
  const config = await fs.readFile(path.join(currentProject, "nextflow.config"), "utf8").catch(() => "");
  return { path: file, content, config, project: path.basename(currentProject) };
});
ipcMain.handle("spec:write", async (_event, content) => {
  try {
    if (!currentProject) throw new Error("No project is open.");
    const file = path.join(currentProject, SPEC_FILE);
    await fs.writeFile(file, String(content));
    return { ok: true, path: file };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

// Pick a saved pipeline file and read it
ipcMain.handle("pipeline:open", async (event) => {
  const res = await dialog.showOpenDialog(BrowserWindow.fromWebContents(event.sender), {
    title: "Open pipeline", defaultPath: currentProject || undefined, filters: jsonFilters, properties: ["openFile"],
  });
  if (res.canceled) return null;
  return readPipelineFile(res.filePaths[0]);
});

// The open project's saved pipeline, if it has one
ipcMain.handle("pipeline:loadProject", async () => {
  if (!currentProject) return null;
  const file = path.join(currentProject, PIPELINE_FILE);
  return (await exists(file)) ? readPipelineFile(file) : null;
});

async function readPipelineFile(file) {
  try {
    const data = JSON.parse(await fs.readFile(file, "utf8"));
    if (data.app !== "PipeBuilder" || !Array.isArray(data.blocks)) throw new Error("not a PipeBuilder pipeline file");
    return { ok: true, data, path: file };
  } catch (err) {
    return { ok: false, error: `${path.basename(file)}: ${err.message}`, path: file };
  }
}

app.whenReady().then(() => {
  protocol.handle("pbview", serveViewFile);
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  terminals.killAll();
  if (process.platform !== "darwin") app.quit();
});
