// PipeBuilder - Copyright (c) 2026 Jesse Gunn. All rights reserved. Proprietary; see LICENSE.txt.

// Running the generated pipeline on an SSH host (e.g. a cluster login node) instead of in local Docker.
//
// PipeBuilder uses the ssh and tar programs that come with Windows, the same commands you'd type in a
// terminal, so it uses your own SSH setup (~/.ssh/config, keys, known_hosts). It never asks for or stores
// a password: connections run with BatchMode, so a host that needs a password fails with a clear message.
//
// A remote run:
//   1. copies the project (without work/, results/, .nextflow/ and files over BIG_FILE_MB) to the remote folder
//   2. writes .pipebuilder/remote_run.sh there and submits it as a job (SGE qsub or Slurm sbatch)
//   3. follows the job's log (.pipebuilder/remote.log) over SSH and reads trace.txt back when it ends
// Settings are per project, in <project>/.pipebuilder/remote.json.
const { spawn } = require("child_process");
const path = require("path");
const os = require("os");
const fs = require("fs/promises");

const BIG_FILE_MB = 50;
const SKIP_DIRS = new Set(["work", "results", ".nextflow", ".git", "node_modules"]);
const DONE_MARK = "PIPEBUILDER_EXIT";

const DEFAULTS = {
  host: "",                       // a Host from ~/.ssh/config, or user@hostname
  dir: "",                        // remote project folder; empty = ~/pipebuilder/<project name>
  setup: "module load nextflow",  // shell lines run before nextflow
  scheduler: "sge",               // "sge" (qsub) or "slurm" (sbatch)
  submitOptions: "",              // extra qsub/sbatch options, e.g. -P myproject -l h_rt=12:00:00
  profile: "",                    // -profile for real runs, e.g. cluster
};

// ---------- Settings ----------
const settingsFile = (project) => path.join(project, ".pipebuilder", "remote.json");
async function loadRemoteSettings(project) {
  try { return { ...DEFAULTS, ...JSON.parse(await fs.readFile(settingsFile(project), "utf8")) }; } catch { return { ...DEFAULTS }; }
}
async function saveRemoteSettings(project, s) {
  const clean = {};
  for (const k of Object.keys(DEFAULTS)) clean[k] = String(s?.[k] ?? DEFAULTS[k]).trim();
  if (!["sge", "slurm"].includes(clean.scheduler)) clean.scheduler = "sge";
  await fs.mkdir(path.dirname(settingsFile(project)), { recursive: true });
  await fs.writeFile(settingsFile(project), JSON.stringify(clean, null, 2) + "\n");
  return clean;
}
const remoteDir = (s, project) => s.dir || `~/pipebuilder/${path.basename(project).replace(/[^\w.-]/g, "_")}`;

// Host names from ~/.ssh/config (no wildcard patterns), for the host suggestions
async function sshConfigHosts() {
  const text = await fs.readFile(path.join(os.homedir(), ".ssh", "config"), "utf8").catch(() => "");
  const hosts = new Set();
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^\s*Host\s+(.+)$/i);
    if (m) for (const h of m[1].trim().split(/\s+/)) if (!/[*?!]/.test(h)) hosts.add(h);
  }
  return [...hosts];
}

// ---------- Shell helpers ----------
// Single-quote for the remote shell (bash)
const sq = (s) => `'${String(s).replace(/'/g, `'\\''`)}'`;
// A remote path, quoted, with a leading ~ left for the shell to expand
const rpath = (p) => (p === "~" ? '"$HOME"' : p.startsWith("~/") ? `"$HOME"/${sq(p.slice(2))}` : sq(p));

const SSH_OPTS = ["-o", "BatchMode=yes", "-o", "ConnectTimeout=15", "-o", "ServerAliveInterval=30"];

// Run a command on the host through a login shell (so `module` and the user's PATH work)
function sshArgs(host, command) {
  return [...SSH_OPTS, host, `bash -lc ${sq(command)}`];
}
function sshExec(host, command, { timeout = 60000, input = null } = {}) {
  return new Promise((resolve) => {
    const child = spawn("ssh", sshArgs(host, command), { windowsHide: true });
    let stdout = "", stderr = "";
    const timer = setTimeout(() => child.kill(), timeout);
    child.stdout.on("data", (d) => { stdout += d; });
    child.stderr.on("data", (d) => { stderr += d; });
    child.on("error", (err) => { clearTimeout(timer); resolve({ code: -1, stdout, stderr: err.code === "ENOENT" ? "The ssh command wasn't found. Install the Windows OpenSSH Client (Settings → System → Optional features)." : err.message }); });
    child.on("close", (code) => { clearTimeout(timer); resolve({ code, stdout, stderr }); });
    if (input !== null) child.stdin.end(input);
  });
}

// Turn ssh's error output into a sentence for the Output panel
function explainSshError(stderr, host) {
  const e = stderr.trim();
  // Key accepted, but the host also wants a password/Duo answer (keyboard-interactive), which can't be given here
  if (/Permission denied \((?=[^)]*keyboard-interactive)(?![^)]*publickey)[^)]*\)/i.test(e)) return `${host} accepted your SSH key but also asks for a second step (password or Duo), which PipeBuilder can't answer. Connect through your organization's VPN (many hosts skip the second step on their own network) and try again.`;
  if (/Permission denied/i.test(e)) return `${host} refused the login. PipeBuilder needs SSH key login (it can't type a password): set up a key with ssh-keygen and ssh-copy-id, then check that "ssh ${host}" logs in without asking for a password.`;
  if (/Host key verification failed/i.test(e)) return `${host} isn't in your known_hosts yet. Run "ssh ${host}" once in a terminal and accept its key, then try again.`;
  if (/Could not resolve hostname|Name or service not known/i.test(e)) return `Couldn't find the host "${host}". Check the name, or add it to ~/.ssh/config.`;
  if (/timed out|Connection refused|Network is unreachable/i.test(e)) return `Couldn't reach ${host}: ${e.split("\n").pop()} (off campus you may need the VPN).`;
  return e || `ssh to ${host} failed.`;
}

// ---------- Checking the host ----------
async function testConnection(s) {
  if (!s.host) return { ok: false, error: "Enter a host first." };
  const submit = s.scheduler === "slurm" ? "sbatch" : "qsub";
  const cmd = [
    "echo PB_HOST $(hostname)",
    `${s.setup || "true"} >/dev/null 2>&1; nextflow -version 2>/dev/null | grep -o 'version [0-9.]*' | head -1 | sed 's/^/PB_NF /'`,
    `command -v ${submit} >/dev/null && echo PB_SUBMIT yes`,
  ].join("; ");
  const r = await sshExec(s.host, cmd, { timeout: 60000 });
  if (r.code !== 0 && !/PB_HOST/.test(r.stdout)) return { ok: false, error: explainSshError(r.stderr, s.host) };
  const host = r.stdout.match(/PB_HOST (\S+)/)?.[1] || s.host;
  const nf = r.stdout.match(/PB_NF version ([\d.]+)/)?.[1];
  const hasSubmit = /PB_SUBMIT yes/.test(r.stdout);
  const problems = [];
  if (!nf) problems.push(`nextflow wasn't found after running the setup commands (${s.setup || "none"}).`);
  if (!hasSubmit) problems.push(`${submit} wasn't found, so jobs can't be submitted with ${s.scheduler === "slurm" ? "Slurm" : "SGE"}.`);
  return { ok: !problems.length, host, nextflow: nf, problems };
}

// ---------- Copying the project ----------
// Files to send, relative to the project with "/" separators. Big files are left out (and listed).
async function projectFiles(project) {
  const files = [], skipped = [];
  async function walk(dir, rel) {
    for (const e of await fs.readdir(dir, { withFileTypes: true })) {
      const r = rel ? `${rel}/${e.name}` : e.name;
      if (e.isDirectory()) {
        if (SKIP_DIRS.has(e.name) && !rel) continue;
        await walk(path.join(dir, e.name), r);
      } else if (e.isFile()) {
        if (!rel && /^\.nextflow\.log/.test(e.name)) continue;
        if (r === ".pipebuilder/trace.txt" || r === ".pipebuilder/remote.log") continue;
        const { size } = await fs.stat(path.join(dir, e.name));
        if (size > BIG_FILE_MB * 1024 * 1024) skipped.push({ path: r, mb: Math.round(size / 1048576) });
        else files.push(r);
      }
    }
  }
  await walk(project, "");
  return { files, skipped };
}

// tar the files locally and unpack them in the remote folder, in one ssh connection
async function syncProject(project, s, dir) {
  const { files, skipped } = await projectFiles(project);
  const listFile = path.join(project, ".pipebuilder", "remote_files.txt");
  await fs.writeFile(listFile, files.join("\n") + "\n");
  return new Promise((resolve) => {
    const tar = spawn("tar", ["-cf", "-", "-C", project, "-T", listFile], { windowsHide: true });
    const ssh = spawn("ssh", sshArgs(s.host, `mkdir -p ${rpath(dir)} && tar -xf - -C ${rpath(dir)}`), { windowsHide: true });
    let tarErr = "", sshErr = "", tarCode = null;
    tar.stdout.pipe(ssh.stdin);
    tar.stderr.on("data", (d) => { tarErr += d; });
    ssh.stderr.on("data", (d) => { sshErr += d; });
    ssh.stdout.resume();
    tar.on("error", (err) => { tarErr += err.message; ssh.stdin.end(); });
    tar.on("close", (code) => { tarCode = code; });
    ssh.on("error", (err) => resolve({ ok: false, error: err.code === "ENOENT" ? "The ssh command wasn't found." : err.message }));
    ssh.on("close", (code) => {
      fs.rm(listFile, { force: true }).catch(() => {});
      if (code !== 0) resolve({ ok: false, error: explainSshError(sshErr, s.host) });
      else if (tarCode) resolve({ ok: false, error: `Couldn't pack the project: ${tarErr.trim()}` });
      else resolve({ ok: true, count: files.length, skipped });
    });
  });
}

// ---------- The job ----------
function jobScript(s, dir, { stub }) {
  const nf = ["nextflow", "run", "main.nf", "-ansi-log", "false", "-with-trace", ".pipebuilder/trace.txt"];
  if (stub) nf.push("-stub", "-c", ".pipebuilder/stub.config");
  else if (s.profile) nf.push("-profile", sq(s.profile));
  const header = s.scheduler === "slurm"
    ? ["#SBATCH --job-name=pipebuilder", "#SBATCH --output=/dev/null"]
    : ["#$ -N pipebuilder", "#$ -S /bin/bash", "#$ -j y", "#$ -o /dev/null"];
  return [
    "#!/bin/bash -l",
    ...header,
    "# Written by PipeBuilder for one run of this project; it's replaced on the next run.",
    `cd ${rpath(dir)} || exit 1`,
    "exec > .pipebuilder/remote.log 2>&1",
    "rm -f .pipebuilder/trace.txt",
    `echo "Running on $(hostname) in $(pwd)"`,
    "# Batch jobs don't always start a login shell: load the profile so `module` works",
    "type module >/dev/null 2>&1 || { [ -f /etc/profile ] && . /etc/profile >/dev/null 2>&1; }",
    s.setup || "",
    nf.join(" "),
    "code=$?",
    `echo "${DONE_MARK} $code"`,
    "exit $code",
    "",
  ].join("\n");
}

async function submitJob(s, dir, opts) {
  const script = jobScript(s, dir, opts);
  const submit = s.scheduler === "slurm"
    ? `sbatch --parsable ${s.submitOptions} .pipebuilder/remote_run.sh`
    : `qsub -terse -cwd ${s.submitOptions} .pipebuilder/remote_run.sh`;
  const cmd = `cd ${rpath(dir)} && cat > .pipebuilder/remote_run.sh && chmod +x .pipebuilder/remote_run.sh && rm -f .pipebuilder/remote.log .pipebuilder/trace.txt && ${submit}`;
  const r = await sshExec(s.host, cmd, { input: script });
  const jobId = r.stdout.trim().split(/\s+/).pop()?.split(/[.;]/)[0];
  if (r.code !== 0 || !/^\d+$/.test(jobId || "")) {
    return { ok: false, error: r.code === 255 ? explainSshError(r.stderr, s.host) : `Submitting the job failed: ${(r.stderr || r.stdout).trim()}` };
  }
  return { ok: true, jobId };
}

// Is the job still queued or running?
async function jobState(s, jobId) {
  const cmd = s.scheduler === "slurm"
    ? `squeue -h -j ${jobId} -o %T 2>/dev/null`
    : `qstat 2>/dev/null | awk '$1 == "${jobId}" { print $5 }'`;
  const r = await sshExec(s.host, cmd, { timeout: 30000 });
  if (r.code === 255) return "unknown"; // couldn't connect this time
  const st = r.stdout.trim();
  if (!st) return "gone";
  return /^(qw|hqw|PENDING|CONFIGURING)/.test(st) ? "queued" : "running";
}

const cancelJob = (s, jobId) => sshExec(s.host, s.scheduler === "slurm" ? `scancel ${jobId}` : `qdel ${jobId}`, { timeout: 30000 });

// Follow the job's log: calls onLine for each line. Returns { stop() }.
function followLog(s, dir, onLine) {
  const child = spawn("ssh", sshArgs(s.host, `cd ${rpath(dir)} && touch .pipebuilder/remote.log && tail -n +1 -F .pipebuilder/remote.log 2>/dev/null`), { windowsHide: true });
  let buf = "";
  child.stdout.on("data", (d) => {
    buf += d.toString();
    const lines = buf.split(/\r?\n/);
    buf = lines.pop();
    for (const line of lines) onLine(line);
  });
  child.stderr.resume();
  child.on("error", () => {});
  return { child, stop: () => { try { child.kill(); } catch {} } };
}

const readRemoteFile = (s, dir, rel) => sshExec(s.host, `cat ${rpath(dir)}/${sq(rel)} 2>/dev/null`, { timeout: 60000 });

module.exports = {
  DEFAULTS, DONE_MARK, BIG_FILE_MB,
  loadRemoteSettings, saveRemoteSettings, remoteDir, sshConfigHosts,
  testConnection, syncProject, submitJob, jobState, cancelJob, followLog, readRemoteFile, jobScript, projectFiles,
};
