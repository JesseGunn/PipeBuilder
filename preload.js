// PipeBuilder - Copyright (c) 2026 Jesse Gunn. All rights reserved. Proprietary; see LICENSE.txt.
// Safe bridge between the sandboxed interface and the main process.
// The interface can only call these functions; it never gets direct file access.
const { contextBridge, ipcRenderer, webUtils } = require("electron");

contextBridge.exposeInMainWorld("pipebuilder", {
  // { demo, allowed, name, version, copyright }: which edition this is
  info: ipcRenderer.sendSync("app:info"),
  showAbout: () => ipcRenderer.invoke("app:about"),
  chooseFolder: () => ipcRenderer.invoke("dialog:chooseFolder"),
  chooseFile: () => ipcRenderer.invoke("dialog:chooseFile"),
  createProject: (options) => ipcRenderer.invoke("project:create", options),
  openProject: () => ipcRenderer.invoke("project:open"),
  getLastProject: () => ipcRenderer.invoke("project:getLast"),
  readProjectFile: (relPath) => ipcRenderer.invoke("project:readFile", relPath),
  openProjectFileOutside: (relPath) => ipcRenderer.invoke("project:openOutside", relPath),
  makeProjectFile: (destRel, name, content, isFolder) => ipcRenderer.invoke("project:makeFile", destRel, name, content, isFolder),
  renameProjectItem: (rel, newName) => ipcRenderer.invoke("project:rename", rel, newName),
  trashProjectItem: (rel) => ipcRenderer.invoke("project:trash", rel),
  pasteProjectItem: (srcRel, destRel, mode) => ipcRenderer.invoke("project:paste", srcRel, destRel, mode),
  revealProjectItem: (rel) => ipcRenderer.invoke("project:reveal", rel),
  copyText: (text) => ipcRenderer.invoke("app:copyText", text),
  writeProjectFile: (relPath, content) => ipcRenderer.invoke("project:writeFile", relPath, content),
  refreshProject: () => ipcRenderer.invoke("project:refresh"),
  // Copy files into a project folder (destRel: relative to the project root, "" for the root)
  pathForFile: (file) => webUtils.getPathForFile(file), // a File dropped from File Explorer -> its full path
  addFiles: (destRel, paths) => ipcRenderer.invoke("project:addFiles", destRel, paths),
  chooseAndAddFiles: (destRel) => ipcRenderer.invoke("project:chooseAndAddFiles", destRel),
  // Saving / opening the pipeline on the grid
  savePipeline: (data, target, saveAs) => ipcRenderer.invoke("pipeline:save", data, target, saveAs),
  openPipeline: () => ipcRenderer.invoke("pipeline:open"),
  loadProjectPipeline: () => ipcRenderer.invoke("pipeline:loadProject"),
  listChannels: () => ipcRenderer.invoke("channels:list"),
  listPipelines: () => ipcRenderer.invoke("pipelines:list"),
  saveAsPremade: (data) => ipcRenderer.invoke("pipelines:save", data),
  deletePremade: (id) => ipcRenderer.invoke("pipelines:delete", id),
  // library: "channels" | "pipelines"; parts: e.g. ["04_quality_control", "fastqc", "main.nf"]
  readLibraryFile: (library, parts) => ipcRenderer.invoke("library:readFile", library, parts),
  // specifications.md in the open project
  readSpec: () => ipcRenderer.invoke("spec:read"),
  writeSpec: (content) => ipcRenderer.invoke("spec:write", content),
  // Blocks the user makes, saved in <project>/blocks/
  listProjectBlocks: () => ipcRenderer.invoke("projectBlocks:list"),
  saveProjectBlock: (data) => ipcRenderer.invoke("projectBlocks:save", data),
  deleteProjectBlock: (data) => ipcRenderer.invoke("projectBlocks:delete", data),
  lookupSoftware: (spec) => ipcRenderer.invoke("software:lookup", spec),
  openExternal: (url) => ipcRenderer.invoke("shell:openExternal", url),
  // Scripts in <project>/bin/ (the Bins tab)
  listBins: () => ipcRenderer.invoke("bins:list"),
  readBin: (name) => ipcRenderer.invoke("bins:read", name),
  writeBin: (data) => ipcRenderer.invoke("bins:write", data),
  deleteBin: (name) => ipcRenderer.invoke("bins:delete", name),
  checkPython: (content) => ipcRenderer.invoke("bins:check", content),

  // Terminal panel (a shell in a pseudo-terminal, shown with xterm.js)
  termStart: (size) => ipcRenderer.invoke("term:start", size),
  termWrite: (id, data) => ipcRenderer.send("term:write", { id, data }),
  termResize: (id, cols, rows) => ipcRenderer.send("term:resize", { id, cols, rows }),
  termKill: (id) => ipcRenderer.invoke("term:kill", id),
  onTermData: (callback) => {
    const listener = (_event, msg) => callback(msg);
    ipcRenderer.on("term:data", listener);
    return () => ipcRenderer.removeListener("term:data", listener);
  },
  onTermExit: (callback) => {
    const listener = (_event, msg) => callback(msg);
    ipcRenderer.on("term:exit", listener);
    return () => ipcRenderer.removeListener("term:exit", listener);
  },

  // Docker and stub runs
  dockerStatus: () => ipcRenderer.invoke("docker:status"),
  startDocker: () => ipcRenderer.invoke("docker:start"),
  runStub: (graph) => ipcRenderer.invoke("run:stub", graph),
  // File block paths edited by hand in nextflow.config: [{ blockId, name, path }]
  configFileEdits: (graph) => ipcRenderer.invoke("project:configFileEdits", graph),
  // Download results/ and logs from the host: find the run folder through a logged-in terminal, then download
  remoteDownloadInfo: (termIds) => ipcRenderer.invoke("remote:downloadInfo", termIds),
  remoteDownload: (termId, where) => ipcRenderer.invoke("remote:download", termId, where),
  stopRun: (opts) => ipcRenderer.invoke("run:stop", opts),
  // Runs on a remote host through the Terminal panel (termId: its session). mode: "stub" or "run".
  runInTerminal: (graph, mode, termId) => ipcRenderer.invoke("run:terminal", graph, mode, termId),
  getRemoteSettings: () => ipcRenderer.invoke("remote:getSettings"),
  saveRemoteSettings: (s) => ipcRenderer.invoke("remote:saveSettings", s),
  openRunFolder: () => ipcRenderer.invoke("run:openFolder"),
  importNfCore: (input) => ipcRenderer.invoke("nfcore:import", input),
  onNfCoreProgress: (callback) => {
    const listener = (_event, data) => callback(data);
    ipcRenderer.on("nfcore:progress", listener);
    return () => ipcRenderer.removeListener("nfcore:progress", listener);
  },
  onRunEvent: (callback) => {
    const listener = (_event, data) => callback(data);
    ipcRenderer.on("run:event", listener);
    return () => ipcRenderer.removeListener("run:event", listener);
  },
});
