// PipeBuilder - Copyright (c) 2026 Jesse Gunn. All rights reserved. Proprietary; see LICENSE.txt.

// The Terminal panel: a real shell (Windows PowerShell) running in a pseudo-terminal (node-pty).
// The interface shows it with xterm.js and sends keystrokes back; everything typed runs as the user,
// exactly as in a normal terminal window (so `ssh` can ask for a password or Duo here).
const os = require("os");
const fs = require("fs");

let pty = null;
try { pty = require("@lydell/node-pty"); } catch { pty = null; }

// getStartDir: the open project's folder, or null
function register(ipcMain, getStartDir) {
  const sessions = new Map(); // id -> { proc, sender }
  let nextId = 1;

  const shellPath = () => process.env.PIPEBUILDER_SHELL || "powershell.exe";

  ipcMain.handle("term:start", (event, { cols, rows } = {}) => {
    if (!pty) return { ok: false, error: "The terminal component (node-pty) couldn't be loaded." };
    const start = getStartDir();
    const cwd = start && fs.existsSync(start) ? start : os.homedir();
    let proc;
    try {
      proc = pty.spawn(shellPath(), [], {
        name: "xterm-256color",
        cols: Math.max(2, cols | 0 || 80),
        rows: Math.max(2, rows | 0 || 24),
        cwd,
        env: process.env,
      });
    } catch (err) {
      return { ok: false, error: `Couldn't start ${shellPath()}: ${err.message}` };
    }
    const id = nextId++;
    const sender = event.sender;
    sessions.set(id, { proc, sender });
    proc.onData((data) => { if (!sender.isDestroyed()) sender.send("term:data", { id, data }); });
    proc.onExit(({ exitCode }) => {
      sessions.delete(id);
      if (!sender.isDestroyed()) sender.send("term:exit", { id, code: exitCode });
    });
    // Close the shell if the window goes away
    sender.once("destroyed", () => { try { proc.kill(); } catch {} sessions.delete(id); });
    return { ok: true, id, cwd, shell: shellPath() };
  });

  ipcMain.on("term:write", (_e, { id, data }) => {
    const s = sessions.get(id);
    if (s && typeof data === "string") s.proc.write(data);
  });
  ipcMain.on("term:resize", (_e, { id, cols, rows }) => {
    const s = sessions.get(id);
    if (s && cols > 1 && rows > 1) { try { s.proc.resize(cols | 0, rows | 0); } catch {} }
  });
  ipcMain.handle("term:kill", (_e, id) => {
    const s = sessions.get(id);
    if (!s) return { ok: false };
    try { s.proc.kill(); } catch {}
    sessions.delete(id);
    return { ok: true };
  });

  return { killAll: () => { for (const s of sessions.values()) { try { s.proc.kill(); } catch {} } sessions.clear(); } };
}

module.exports = { register };
