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
  const sessions = new Map(); // id -> { proc, sender, listeners, exitListeners }
  let nextId = 1;
  // A shell has ended: forget it and tell whoever was using it (e.g. a run typed into it)
  function ended(id) {
    const s = sessions.get(id);
    if (!s) return;
    sessions.delete(id);
    for (const fn of s.exitListeners) { try { fn(); } catch {} }
    s.exitListeners.clear();
  }

  const shellPath = () => process.env.PIPEBUILDER_SHELL || "powershell.exe";

  ipcMain.handle("term:start", (event, { cols, rows } = {}) => {
    if (!pty) return { ok: false, error: "The terminal component (node-pty) couldn't be loaded." };
    const start = getStartDir();
    const cwd = start && fs.existsSync(start) ? start : os.homedir();
    const opts = {
      name: "xterm-256color",
      cols: Math.max(2, cols | 0 || 80),
      rows: Math.max(2, rows | 0 || 24),
      cwd,
      env: process.env,
    };
    let proc;
    try {
      // On Windows, use the ConPTY that ships with node-pty (conpty.dll + OpenConsole.exe, as in Windows Terminal).
      // Windows' built-in one buffers output: about 7x slower keystroke echo, which is very noticeable over ssh.
      // If those files can't be loaded, fall back to the built-in one.
      try {
        proc = pty.spawn(shellPath(), [], { ...opts, useConptyDll: process.platform === "win32" });
      } catch {
        proc = pty.spawn(shellPath(), [], opts);
      }
    } catch (err) {
      return { ok: false, error: `Couldn't start ${shellPath()}: ${err.message}` };
    }
    const id = nextId++;
    const sender = event.sender;
    const listeners = new Set(); // main-process watchers of the output (remote runs, see runner.js)
    const exitListeners = new Set(); // called once when the shell ends (closed, killed or exited)
    const session = { proc, sender, listeners, exitListeners };
    sessions.set(id, session);
    proc.onData((data) => {
      if (!sender.isDestroyed()) sender.send("term:data", { id, data });
      for (const fn of listeners) { try { fn(data); } catch {} }
    });
    proc.onExit(({ exitCode }) => {
      ended(id);
      if (!sender.isDestroyed()) sender.send("term:exit", { id, code: exitCode });
    });
    // Close the shell if the window goes away
    sender.once("destroyed", () => { try { proc.kill(); } catch {} ended(id); });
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
    ended(id);
    return { ok: true };
  });

  return {
    killAll: () => { for (const [id, s] of [...sessions]) { try { s.proc.kill(); } catch {} ended(id); } },
    // A terminal the app can type into and watch: { write(text), watch(fn) -> unwatch, onExit(fn) -> off }, or null
    session: (id) => {
      const s = sessions.get(id);
      if (!s) return null;
      return {
        write: (text) => { if (sessions.has(id)) s.proc.write(text); },
        watch: (fn) => { s.listeners.add(fn); return () => s.listeners.delete(fn); },
        onExit: (fn) => { s.exitListeners.add(fn); return () => s.exitListeners.delete(fn); },
        alive: () => sessions.has(id),
      };
    },
  };
}

module.exports = { register };
