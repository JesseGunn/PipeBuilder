// PipeBuilder - Copyright (c) 2026 Jesse Gunn. All rights reserved. Proprietary; see LICENSE.txt.

// Running the generated pipeline on a remote host through the Terminal panel.
//
// The user logs in to the host in the Terminal themselves (ssh, password, Duo: whatever the host asks),
// and loads what Nextflow needs there (module load, conda activate). PipeBuilder then types into that
// same shell, so it needs no SSH keys and never sees a password:
//   1. checks the terminal is at a bash prompt on the host (not the local PowerShell)
//   2. sends the project as a base64 .tar.gz (without work/, results/, .nextflow/ and big files),
//      decoded on the host by `base64 -d` with terminal echo off, into the remote folder
//   3. runs `nextflow run main.nf ...` in the foreground and watches its output for
//      "Submitted process" lines and the final exit code; a short task summary marks blocks passed/failed
//   (or, for "submit as job", writes a job script and submits it with qsub, so the run keeps going after you
//   disconnect)
// Settings are per project, in <project>/.pipebuilder/remote.json: { dir, profile, jobProject, jobTime, jobSetup }.
const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs/promises");

const BIG_FILE_MB = 50;
const MAX_UPLOAD_MB = 20; // sent through the terminal as text, so keep it modest
const SKIP_DIRS = new Set(["work", "results", ".nextflow", ".git", "node_modules"]);

const DEFAULTS = {
  dir: "",      // folder on the host; empty = ~/pipebuilder/<project name>
  profile: "",  // -profile for real runs, e.g. singularity,cluster
  // Batch jobs (Run · submit as job): Nextflow itself runs as an SGE job, so it keeps going after you disconnect
  jobProject: "",          // qsub -P (e.g. myproject); empty: none
  jobTime: "24:00:00",     // qsub -l h_rt: the time limit for the whole pipeline
  jobSetup: "",            // extra lines run before nextflow in the job (e.g. module load ...)
};

// ---------- Settings ----------
const settingsFile = (project) => path.join(project, ".pipebuilder", "remote.json");
function cleanSettings(s) {
  const str = (v) => String(v ?? "").trim();
  return {
    dir: str(s?.dir),
    profile: str(s?.profile),
    jobProject: str(s?.jobProject),
    jobTime: /^\d+(:\d{1,2}){0,2}$/.test(str(s?.jobTime)) ? str(s.jobTime) : DEFAULTS.jobTime,
    jobSetup: String(s?.jobSetup ?? "").replace(/\r\n/g, "\n").trim(),
  };
}
async function loadRemoteSettings(project) {
  try {
    return cleanSettings(JSON.parse(await fs.readFile(settingsFile(project), "utf8")));
  } catch { return { ...DEFAULTS }; }
}
async function saveRemoteSettings(project, s) {
  const clean = cleanSettings(s);
  await fs.mkdir(path.dirname(settingsFile(project)), { recursive: true });
  await fs.writeFile(settingsFile(project), JSON.stringify(clean, null, 2) + "\n");
  return clean;
}
const remoteDir = (s, project) => s.dir || `~/pipebuilder/${path.basename(project).replace(/[^\w.-]/g, "_")}`;

// ---------- Shell helpers (the remote shell is bash) ----------
const sq = (s) => `'${String(s).replace(/'/g, `'\\''`)}'`;
// A remote path, quoted, with a leading ~ left for the shell to expand
const rpath = (p) => (p === "~" ? '"$HOME"' : p.startsWith("~/") ? `"$HOME"/${sq(p.slice(2))}` : sq(p));

// ---------- The project archive ----------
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
        if (r === ".pipebuilder/trace.txt" || r.startsWith(".pipebuilder/upload")) continue;
        const { size } = await fs.stat(path.join(dir, e.name));
        if (size > BIG_FILE_MB * 1024 * 1024) skipped.push({ path: r, mb: Math.round(size / 1048576) });
        else files.push(r);
      }
    }
  }
  await walk(project, "");
  return { files, skipped };
}

// .tar.gz of the project (ustar format, which GNU tar on Linux reads without warnings), as base64 lines
async function packProject(project) {
  const { files, skipped } = await projectFiles(project);
  const pb = path.join(project, ".pipebuilder");
  await fs.mkdir(pb, { recursive: true });
  const listFile = path.join(pb, "upload_files.txt"), tarFile = path.join(pb, "upload.tgz");
  await fs.writeFile(listFile, files.join("\n") + "\n");
  // Windows' own tar (bsdtar): a GNU tar earlier on PATH (e.g. from Git) reads "C:\..." as a remote host
  const winTar = path.join(process.env.SystemRoot || "C:\\Windows", "System32", "tar.exe");
  const tarExe = await fs.access(winTar).then(() => winTar, () => "tar");
  const err = await new Promise((resolve) => {
    const tar = spawn(tarExe, ["--format", "ustar", "-czf", tarFile, "-C", project, "-T", listFile], { windowsHide: true });
    let stderr = "";
    tar.stderr.on("data", (d) => { stderr += d; });
    tar.on("error", (e) => resolve(e.message));
    tar.on("close", (code) => resolve(code ? stderr.trim() || `tar exited with code ${code}` : null));
  });
  const data = err ? null : await fs.readFile(tarFile);
  await fs.rm(listFile, { force: true });
  await fs.rm(tarFile, { force: true });
  if (err) return { ok: false, error: `Couldn't pack the project: ${err}` };
  if (data.length > MAX_UPLOAD_MB * 1024 * 1024) {
    return { ok: false, error: `The project is ${Math.round(data.length / 1048576)} MB packed, too much to send through the terminal (limit ${MAX_UPLOAD_MB} MB). Move large data out of the project, or put it on the host.` };
  }
  const b64 = data.toString("base64");
  const lines = b64.match(/.{1,76}/g) || [];
  return { ok: true, lines, count: files.length, skipped, bytes: data.length };
}

// ---------- Talking to the shell in the terminal ----------
const stripAnsi = (s) => s.replace(/\x1b\][^\x07\x1b]*(\x07|\x1b\\)/g, "").replace(/\x1b\[[0-9;?]*[ -\/]*[@-~]/g, "").replace(/\x1b[()][A-Z0-9]/g, "");

// A watcher over the terminal's output: wait for a pattern, see each complete line.
function shellDriver(session) {
  let text = "", partial = "";
  const waiters = new Set(), lineFns = new Set();
  const unwatch = session.watch((chunk) => {
    const clean = stripAnsi(chunk);
    text = (text + clean).slice(-200000);
    partial += clean;
    const lines = partial.split(/\r?\n/);
    partial = lines.pop();
    for (const l of lines) for (const fn of lineFns) fn(l.replace(/\r/g, ""));
    for (const w of [...waiters]) {
      const m = text.slice(w.from).match(w.re);
      if (m) { waiters.delete(w); clearTimeout(w.timer); w.resolve(m); }
    }
  });
  return {
    write: (s) => session.write(s),
    // Resolves with the match, or null after timeoutMs (or when cancelled)
    waitFor(re, timeoutMs) {
      return new Promise((resolve) => {
        const w = { re, from: text.length, resolve };
        w.timer = setTimeout(() => { waiters.delete(w); resolve(null); }, timeoutMs);
        waiters.add(w);
      });
    },
    onLine: (fn) => { lineFns.add(fn); return () => lineFns.delete(fn); },
    cancelWaits() { for (const w of [...waiters]) { waiters.delete(w); clearTimeout(w.timer); w.resolve(null); } },
    close() { this.cancelWaits(); lineFns.clear(); unwatch(); },
  };
}

// Markers: the command line typed into the terminal is echoed back, so a marker is written as arithmetic
// ($((n+1))) and only its result (the printed number) counts as an answer from the shell.
let markerBase = Math.floor(Math.random() * 1e6) * 10;
function marker(tag) {
  markerBase += 10;
  return { cmd: `PB${tag}_$((${markerBase}+1))`, re: new RegExp(`PB${tag}_${markerBase + 1}\\b(.*)`) };
}

// Is the terminal at a bash prompt (on the host)? PowerShell prints PB_x_OK-style text without a number.
async function probeShell(drv) {
  const m = marker("P");
  // Written so PowerShell also reads it without an error (its ${...} variables are just empty)
  drv.write(`echo "${m.cmd}_\${BASH_VERSINFO[0]:-none}_\${OSTYPE}"\r`);
  const r = await drv.waitFor(new RegExp(`${m.re.source.replace("\\b(.*)", "")}_(\\w*)_([\\w.-]*)`), 8000);
  if (!r) return { ok: false, error: "The terminal didn't answer. Make sure it's at a prompt (not inside a running program), then press Run again." };
  if (r[1] === "none" || !/\d/.test(r[1]) || !/linux|darwin/i.test(r[2])) {
    return { ok: false, notConnected: true, error: "The terminal isn't logged in to a Linux host yet. Log in there first (e.g. ssh user@cluster.example.edu), load Nextflow (e.g. module load nextflow), then press Run again." };
  }
  return { ok: true, os: r[2] };
}

// The host's Nextflow version ("26.04.6"), or null when nextflow isn't available in that shell.
// (The first `nextflow` call on a host can take a while: it may download its own files.)
async function nextflowVersion(drv) {
  const m = marker("V");
  drv.write(`echo "${m.cmd} $(nextflow -v 2>/dev/null | grep -o '[0-9][0-9]*\\.[0-9][0-9]*\\.[0-9][0-9]*' | head -1)"\r`);
  const r = await drv.waitFor(new RegExp(`${m.re.source.replace("\\b(.*)", "")} ([\\d.]*)`), 120000);
  return r && r[1] ? r[1] : null;
}

// Nextflow 25.10 made workflow outputs (publish: / output {}) a standard feature; older versions need
// the nextflow.preview.output flag, and 26.04 and later reject that flag.
function needsPreviewOutputFlag(version) {
  const [major, minor] = String(version || "").split(".").map(Number);
  if (!Number.isFinite(major)) return true;
  return major < 25 || (major === 25 && minor < 10);
}

// Send the project into dir on the host. onInfo(line) reports progress.
async function uploadProject(drv, pack, dir) {
  const ready = marker("R"), done = marker("U");
  // Echo off, so the base64 text isn't shown; base64 -d reads it straight from the terminal until Ctrl+D
  drv.write(` stty -echo; mkdir -p ${rpath(dir)} && cd ${rpath(dir)} && echo ${ready.cmd} && base64 -d > .pipebuilder_upload.tgz; stty echo; ` +
    `tar -xzf .pipebuilder_upload.tgz && rm -f .pipebuilder_upload.tgz && echo "${done.cmd} ok" || echo "${done.cmd} failed"\r`);
  if (!await drv.waitFor(ready.re, 20000)) return { ok: false, error: `Couldn't create or open ${dir} on the host.` };
  // Send in pieces so the remote terminal keeps up
  const CHUNK = 40;
  for (let i = 0; i < pack.lines.length; i += CHUNK) {
    drv.write(pack.lines.slice(i, i + CHUNK).join("\r") + "\r");
    await new Promise((r) => setTimeout(r, 15));
  }
  drv.write("\x04"); // end of input for base64 -d
  const r = await drv.waitFor(done.re, 120000);
  if (!r) return { ok: false, error: "The upload didn't finish. Check the terminal for errors." };
  if (!/ok/.test(r[1])) return { ok: false, error: "Unpacking the project on the host failed. See the messages in the terminal." };
  return { ok: true };
}

// The command that runs the pipeline; it ends by printing the exit code and a one-line task summary
function runCommand(dir, { stub, profile }, endMarker) {
  const nf = ["nextflow", "run", "main.nf", "-ansi-log", "false", "-with-trace", ".pipebuilder/trace.txt"];
  if (stub) nf.push("-stub", "-c", ".pipebuilder/stub.config");
  else if (profile) nf.push("-profile", sq(profile));
  // One line "PBT alias:STATUS ..." from trace.txt (FAILED wins over COMPLETED for a block)
  const summary = `awk -F'\\t' 'NR==1{for(i=1;i<=NF;i++){if($i=="name")n=i;if($i=="status")s=i};next}` +
    `{split($n,a," ");k=a[1];if(st[k]!="FAILED")st[k]=$s}END{printf "PBT";for(k in st)printf " %s:%s",k,st[k];print ""}' .pipebuilder/trace.txt 2>/dev/null`;
  return `cd ${rpath(dir)} && rm -f .pipebuilder/trace.txt && ` +
    `{ command -v nextflow >/dev/null || { echo "PipeBuilder: nextflow isn't available in this shell. Load it first (e.g. module load nextflow), then press Run again."; false; }; } && ` +
    `${nf.join(" ")}; echo "${endMarker.cmd} $?"; ${summary}\r`;
}

// ---------- Batch jobs ----------
// The job script, written into the project as .pipebuilder/run_job.sh and copied to the host with it.
// Nextflow runs on a compute node; with a cluster profile its tasks are submitted as their own jobs.
// .pipebuilder/job_env.sh (written on the host when the job is submitted) carries over PATH, JAVA_HOME
// and NXF_/SINGULARITY_/APPTAINER_ settings from the terminal, where you loaded Nextflow.
const JOB_LOG = "pipebuilder_job.log";
function jobScript(project, s) {
  const name = `pb_${path.basename(project).replace(/[^\w.-]/g, "_")}`.slice(0, 60);
  const nf = ["nextflow", "run", "main.nf", "-ansi-log", "false", "-with-trace", ".pipebuilder/trace.txt", "-resume"];
  if (s.profile) nf.push("-profile", sq(s.profile));
  return [
    "#!/bin/bash -l",
    "# Written by PipeBuilder: runs the pipeline as a batch job (submitted with qsub from the Terminal).",
    `#$ -N ${name}`,
    "#$ -cwd",
    "#$ -j y",
    `#$ -o ${JOB_LOG}`,
    `#$ -l h_rt=${s.jobTime || DEFAULTS.jobTime}`,
    ...(s.jobProject ? [`#$ -P ${s.jobProject.replace(/[^\w.-]/g, "")}`] : []),
    "",
    "# The environment of the terminal you submitted from (where Nextflow was loaded)",
    "[ -f .pipebuilder/job_env.sh ] && source .pipebuilder/job_env.sh",
    ...(s.jobSetup ? ["", "# Setup from PipeBuilder's remote settings", s.jobSetup] : []),
    "",
    'echo "PipeBuilder: job ${JOB_ID:-?} started on $(hostname) at $(date)"',
    "rm -f .pipebuilder/trace.txt",
    nf.join(" "),
    "code=$?",
    'echo "PipeBuilder: nextflow finished with exit code $code at $(date)"',
    "exit $code",
    "",
  ].join("\n");
}
// Typed into the terminal after the upload: saves the terminal's environment for the job, then submits it.
// Prints "<marker> <job id>" (qsub -terse), or "<marker> NOQSUB" / "<marker> ERR <message>".
function submitCommand(dir, m) {
  const env = "{ printf 'export PATH=%q\\n' \"$PATH\"; " +
    "[ -n \"${JAVA_HOME:-}\" ] && printf 'export JAVA_HOME=%q\\n' \"$JAVA_HOME\"; " +
    "for v in $(compgen -e | grep -E '^(NXF_|SINGULARITY|APPTAINER|JAVA_)'); do printf 'export %s=%q\\n' \"$v\" \"${!v}\"; done; " +
    "} > .pipebuilder/job_env.sh";
  return `cd ${rpath(dir)} && ${env} && ` +
    `if command -v qsub >/dev/null; then out=$(qsub -terse .pipebuilder/run_job.sh 2>&1); ` +
    `if [[ "$out" =~ ^[0-9]+ ]]; then echo "${m.cmd} \${BASH_REMATCH[0]}"; else echo "${m.cmd} ERR $(echo $out | tr '\\n' ' ')"; fi; ` +
    `else echo "${m.cmd} NOQSUB"; fi\r`;
}

// ---------- Downloading results ----------
// Downloads go over their own ssh connection (full network speed, unlike the terminal), which needs its own
// login: the app runs it in a new terminal tab so the password / Duo prompt shows there.

// Typed into the logged-in terminal: who and where we are on the host, for the ssh command.
// Prints "<marker>|user|host|/absolute/run/folder|yes-if-results/-exists", or "<marker>|NODIR".
// The host is the login node's full name, or else the address this ssh session reached.
function whereCommand(dir, m) {
  return `if cd ${rpath(dir)} 2>/dev/null; then h=$(hostname -f 2>/dev/null); ` +
    `case "$h" in *.*) ;; *) h=$(echo $SSH_CONNECTION | awk '{print $3}');; esac; ` +
    `echo "${m.cmd}|$USER|$h|$(pwd -P)|$([ -d results ] && echo yes)"; cd - >/dev/null; ` +
    `else echo "${m.cmd}|NODIR"; fi\r`;
}
function parseWhere(answer) {
  const [, user, host, dir, results] = String(answer || "").trim().split("|");
  if (user === "NODIR" || !user) return null;
  if (!/^[\w.-]+$/.test(user) || !/^[\w.:-]+$/.test(host || "") || !(dir || "").startsWith("/")) return null;
  return { user, host, dir, hasResults: results === "yes" };
}
// The logs that come back with results/, and their names in the local logs/ folder
const DOWNLOAD_LOGS = [
  ["pipebuilder_job.log", "pipebuilder_job.log"],
  [".nextflow.log", "nextflow.log"],
  [".pipebuilder/trace.txt", "trace.txt"],
];
// A Windows batch file (CRLF) that streams results/ and the logs from the host as a .tar.gz through ssh into
// .pipebuilder/download.tar.gz, then unpacks it into .pipebuilder/download/. Saving it first means a failed
// login (ssh exits 255) is reported as a failure, not as an empty download.
// Prints "<doneTag> <exit code>" when it ends.
function downloadScript({ user, host, dir }, doneTag) {
  const esc = (s) => s.replace(/[.]/g, "\\.");
  const transform = DOWNLOAD_LOGS.map(([from, to]) => `s,^${esc(from)}$,logs/${to},`).join(";");
  // --dereference: Nextflow publishes outputs as symlinks into work/ by default; send the files they point to
  // (Windows can't create the links, and they'd point at nothing here anyway)
  const remoteCmd = `cd ${sq(dir)} && tar czf - --dereference --ignore-failed-read --transform '${transform}' ` +
    `results ${DOWNLOAD_LOGS.map(([from]) => from).join(" ")}`;
  return [
    "@echo off",
    "rem Written by PipeBuilder: downloads results/ and the run's logs from the host (see remote.js)",
    'if exist "%~dp0download" rmdir /s /q "%~dp0download"',
    'mkdir "%~dp0download"',
    "echo.",
    `echo Downloading results/ and logs from ${user}@${host}:${dir}`,
    "echo Approve the login below (password / Duo) if the host asks for it.",
    "echo Then it downloads without showing progress: big results can take a few minutes.",
    "echo.",
    `ssh -o StrictHostKeyChecking=accept-new -o ServerAliveInterval=30 ${user}@${host} "${remoteCmd}" > "%~dp0download.tar.gz"`,
    "if errorlevel 1 goto failed",
    'for %%F in ("%~dp0download.tar.gz") do echo Received %%~zF bytes. Unpacking:',
    '"%SystemRoot%\\System32\\tar.exe" -xvzf "%~dp0download.tar.gz" -C "%~dp0download"',
    "if errorlevel 1 goto failed",
    'del "%~dp0download.tar.gz"',
    `echo ${doneTag} 0`,
    "goto :eof",
    ":failed",
    "set code=%ERRORLEVEL%",
    'del "%~dp0download.tar.gz" 2>nul',
    `echo ${doneTag} %code%`,
    "",
  ].join("\r\n");
}

module.exports = {
  DEFAULTS, BIG_FILE_MB, loadRemoteSettings, saveRemoteSettings, remoteDir,
  projectFiles, packProject, shellDriver, marker, probeShell, nextflowVersion, needsPreviewOutputFlag,
  uploadProject, runCommand, stripAnsi, JOB_LOG, jobScript, submitCommand,
  whereCommand, parseWhere, DOWNLOAD_LOGS, downloadScript,
};
