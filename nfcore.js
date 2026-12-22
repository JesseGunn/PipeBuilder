// PipeBuilder - Copyright (c) 2026 Jesse Gunn. All rights reserved. Proprietary; see LICENSE.txt.
//
// Importing nf-core modules and pipelines (or any GitHub repo laid out the same way) as project blocks.
//
// What the user types is turned into a source (parseSource), its files are fetched from GitHub, and each
// module is converted into a PipeBuilder block (convertModule) in <project>/blocks/<category>/<name>/:
//   - main.nf: the module's own script, with two changes so it fits PipeBuilder's channels:
//       * `meta` (an nf-core map like [id: 'x', single_end: false]) may also be a plain sample name, which is
//         what PipeBuilder's other blocks pass: meta.id etc. go through pbMeta(), added to the file
//       * `conda "${moduleDir}/environment.yml"` becomes the package list from environment.yml, since only
//         main.nf is copied into the generated modules/ folder
//   - description.md: ports from the module's input:/output: lines; types and descriptions from meta.yml
//     Optional inputs (nf-core passes [] for them) are marked "optional" and may be left unconnected.
// A pipeline brings all its modules (modules/nf-core/** and modules/local/**) into one category, copies the
// bin/ scripts its local modules use into the project's bin/, and keeps its README, workflows and configs in
// <project>/nf-core/<pipeline>/ as a reference for wiring the blocks (subworkflows aren't turned into grids).
const path = require("path");
const fs = require("fs/promises");

const UA = { "User-Agent": "PipeBuilder" };
const MAX_FILE = 2 * 1024 * 1024;

// ---------- Reading what the user typed ----------
// -> { kind: "module" | "pipeline" | "repo", owner, repo, ref, path, candidates? } or throws
function parseSource(input) {
  let s = String(input || "").trim().replace(/\s+/g, "").replace(/\/+$/, "").replace(/\.git$/, "");
  if (!s) throw new Error("Enter a GitHub link, or the name of an nf-core module or pipeline.");
  // nf-co.re website pages
  let m = s.match(/^(?:https?:\/\/)?(?:www\.)?nf-co\.re\/modules\/([\w-]+)/i);
  if (m) return moduleByName(m[1].toLowerCase());
  m = s.match(/^(?:https?:\/\/)?(?:www\.)?nf-co\.re\/([\w-]+)(?:\/(\d+\.\d+(?:\.\d+)?|dev))?/i);
  if (m && !["modules", "subworkflows", "pipelines", "docs", "about", "events", "tools"].includes(m[1].toLowerCase())) {
    return { kind: "pipeline", owner: "nf-core", repo: m[1].toLowerCase(), ref: m[2] || "HEAD", path: "" };
  }
  if (/^(?:https?:\/\/)?(?:www\.)?nf-co\.re\b/i.test(s)) throw new Error("Open a module's or pipeline's own page on nf-co.re and copy its address.");
  // github.com/<owner>/<repo>[/tree|blob/<ref>[/<path>]]
  m = s.match(/^(?:https?:\/\/)?(?:www\.)?github\.com\/([\w.-]+)\/([\w.-]+)(?:\/(?:tree|blob)\/([^/]+)(?:\/(.*))?)?$/i);
  if (m) {
    const [, owner, repo, ref = "HEAD", p = ""] = m;
    const sub = p.replace(/\/main\.nf$/, "").replace(/\/+$/, "");
    if (owner.toLowerCase() === "nf-core" && repo.toLowerCase() === "modules") {
      const mm = sub.match(/^modules\/nf-core\/(.+)$/);
      if (!mm) throw new Error("That's the whole nf-core/modules repository: open one module's folder on GitHub (e.g. modules/nf-core/fastqc) and copy that link.");
      return { kind: "module", owner: "nf-core", repo: "modules", ref, path: `modules/nf-core/${mm[1]}`, name: mm[1] };
    }
    return { kind: "repo", owner, repo, ref, path: sub };
  }
  if (/^https?:/i.test(s)) throw new Error("Only github.com and nf-co.re links are supported.");
  // Short names: nf-core/<pipeline>, nf-core/<tool>[/<cmd>], <tool>[/<cmd>]
  s = s.toLowerCase();
  m = s.match(/^nf-core\/([a-z0-9_-]+)$/);
  if (m) return { kind: "pipeline-or-module", owner: "nf-core", repo: m[1], ref: "HEAD", path: "", module: moduleByName(m[1]) };
  m = s.match(/^(?:nf-core\/)?([a-z0-9_-]+(?:\/[a-z0-9_-]+)?)$/);
  if (m) return moduleByName(m[1]);
  throw new Error(`Couldn't read "${input}". Paste a GitHub link (e.g. https://github.com/nf-core/chipseq) or a module name (e.g. samtools/sort).`);
}
// nf-co.re writes samtools/sort as samtools_sort: try the slash form first
function moduleByName(name) {
  const candidates = name.includes("/") ? [name] : [...new Set([name.replace("_", "/"), name])];
  return { kind: "module", owner: "nf-core", repo: "modules", ref: "HEAD", path: null, candidates };
}

// ---------- GitHub ----------
const raw = (src, p) => `https://raw.githubusercontent.com/${src.owner}/${src.repo}/${src.ref}/${p}`;
async function getText(url, { optional = false } = {}) {
  const res = await fetch(url, { headers: UA });
  if (res.status === 404 && optional) return null;
  if (!res.ok) throw new Error(res.status === 404 ? `Not found: ${url}` : `GitHub answered ${res.status} for ${url}`);
  const text = await res.text();
  if (text.length > MAX_FILE) throw new Error(`${url} is too big to import.`);
  return text;
}
async function getTree(src) {
  const res = await fetch(`https://api.github.com/repos/${src.owner}/${src.repo}/git/trees/${src.ref}?recursive=1`, { headers: UA });
  if (res.status === 404) throw new Error(`Couldn't find github.com/${src.owner}/${src.repo}${src.ref === "HEAD" ? "" : ` at ${src.ref}`}. Is it public, and spelled right?`);
  if (res.status === 403 || res.status === 429) throw new Error("GitHub's limit for anonymous requests (60 an hour) is used up. Try again in a while.");
  if (!res.ok) throw new Error(`GitHub answered ${res.status} listing ${src.owner}/${src.repo}.`);
  const j = await res.json();
  return j.tree.filter((t) => t.type === "blob").map((t) => t.path);
}
async function mapLimit(items, n, fn) {
  const out = new Array(items.length);
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => {
    while (i < items.length) { const k = i++; out[k] = await fn(items[k], k); }
  }));
  return out;
}

// ---------- Light readers for the module files ----------
// The lines of a process section (input:, output:), comments removed
function section(script, name) {
  const body = script.match(/process\s+\w+\s*\{([\s\S]*)\}\s*$/)?.[1] || script;
  const m = body.match(new RegExp(`(?:^|\\n)[ \\t]*${name}:[ \\t]*\\n`));
  if (!m) return [];
  const lines = body.slice(m.index + m[0].length).split("\n");
  const out = [];
  for (const l of lines) {
    if (/^\s*(input|output|when|script|shell|exec|stub)\s*:\s*$/.test(l) || /^\s*"""/.test(l)) break;
    const t = l.replace(/\s\/\/.*$/, "").replace(/^\s*\/\/.*$/, "").trim();
    if (t) out.push(t);
  }
  return out;
}
// Elements of one input line: [{ q: "val"|"path"|..., name }]
function inputElements(line) {
  const els = [];
  const re = /\b(val|path|file|env|each)\s*(?:\(\s*['"]?([A-Za-z_]\w*)|\s+([A-Za-z_]\w*))/g;
  let m;
  while ((m = re.exec(line))) els.push({ q: m[1], name: m[2] || m[3] });
  return els;
}
// meta.yml: name -> { pattern, optional, description } for inputs, plus the tool's description and homepage.
// A small indentation-based reader for the fields we need (no YAML library in the app).
function readMetaYml(text) {
  const info = { description: "", homepage: "", inputs: {}, outputs: {} };
  if (!text) return info;
  const lines = text.split(/\r?\n/);
  const top = (k) => { const m = text.match(new RegExp(`^${k}:\\s*(.*)$`, "m")); return m ? m[1].replace(/^["'|>-]+\s*|["']$/g, "").trim() : ""; };
  info.description = top("description");
  if (!info.description) {
    const i = lines.findIndex((l) => /^description:\s*[|>]-?\s*$/.test(l));
    if (i >= 0) info.description = lines.slice(i + 1).filter((l, k, a) => /^\s+\S/.test(l) && a.slice(0, k).every((x) => /^\s+\S/.test(x))).map((l) => l.trim()).join(" ");
  }
  info.homepage = (text.match(/^\s+homepage:\s*["']?([^"'\s]+)/m) || [])[1] || "";
  for (const sec of ["input", "output"]) {
    const start = lines.findIndex((l) => l === `${sec}:`);
    if (start < 0) continue;
    let cur = null, curIndent = 0, descLines = null;
    for (let i = start + 1; i < lines.length && !/^\S/.test(lines[i]); i++) {
      const l = lines[i];
      const item = l.match(/^(\s*)-\s+["']?([^"':]+?)["']?:\s*$/);
      if (item) { cur = { pattern: "", optional: false, description: "" }; curIndent = item[1].length; info[`${sec}s`][item[2]] = cur; descLines = null; continue; }
      if (!cur) continue;
      const indent = l.match(/^\s*/)[0].length;
      if (descLines && indent > curIndent + 4) { descLines.push(l.trim()); cur.description = descLines.join(" "); continue; }
      descLines = null;
      const kv = l.match(/^\s+(\w+):\s*(.*)$/);
      if (!kv) continue;
      const v = kv[2].replace(/^["']|["']$/g, "").trim();
      if (kv[1] === "pattern") cur.pattern = v;
      else if (kv[1] === "optional") cur.optional = /^true$/i.test(v);
      else if (kv[1] === "description") {
        if (/^[|>]/.test(v)) { descLines = []; cur.description = ""; } else cur.description = v;
      }
    }
  }
  return info;
}
// environment.yml dependencies -> "bioconda::samtools=1.21 bioconda::htslib=1.21" (conda/pip lines only)
function condaPackages(envYml) {
  if (!envYml) return "";
  const deps = [];
  let inDeps = false;
  for (const l of envYml.split(/\r?\n/)) {
    if (/^dependencies:\s*$/.test(l)) { inDeps = true; continue; }
    if (inDeps && /^\S/.test(l)) inDeps = false;
    const m = inDeps && l.match(/^\s+-\s+([^\s#:][^\s#]*|[\w-]+::[^\s#]+)\s*$/);
    if (m) deps.push(m[1].replace(/^["']|["']$/g, ""));
  }
  return deps.join(" ");
}

// ---------- Types ----------
const EXT_TYPES = {
  fastq: "fastq", fq: "fastq", fasta: "fasta", fa: "fasta", fna: "fasta", fas: "fasta", faa: "faa",
  bam: "bam", cram: "bam", sam: "bam", bai: "bai", crai: "bai", csi: "bai", fai: "fai",
  gtf: "gtf", gff: "gff", gff3: "gff", bed: "bed", narrowpeak: "bed", broadpeak: "bed", bw: "bigwig", bigwig: "bigwig",
  bedgraph: "bedgraph", bg: "bedgraph", vcf: "vcf", bcf: "vcf", tbi: "tbi", html: "html", zip: "zip", json: "json",
  txt: "txt", log: "txt", tsv: "tsv", csv: "csv", png: "png", pdf: "pdf", svg: "svg", npz: "npz", yml: "yml", yaml: "yml",
  dict: "dict", sizes: "chrom_sizes", mat: "deeptools_matrix", tab: "tsv",
};
const NAME_TYPES = {
  reads: "fastq", fastq: "fastq", bam: "bam", cram: "bam", bai: "bai", fasta: "fasta", genome: "fasta", fai: "fai",
  gtf: "gtf", gff: "gff", bed: "bed", bigwig: "bigwig", vcf: "vcf", tbi: "tbi", html: "html", zip: "zip", json: "json",
  log: "txt", txt: "txt", tsv: "tsv", csv: "csv", png: "png", pdf: "pdf", npz: "npz", sizes: "chrom_sizes", dict: "dict",
  versions: "versions", peaks: "bed", bedgraph: "bedgraph", report: "txt", stats: "txt",
};
function typeFromPattern(p) {
  if (!p) return null;
  let s = String(p).replace(/^["']|["']$/g, "").replace(/\{([^,}]+)[^}]*\}/g, "$1").replace(/\$\{[^}]*\}/g, "x").toLowerCase();
  s = s.replace(/\.(gz|bgz|zst|bz2)$/, "");
  const ext = (s.match(/\.([a-z0-9]+)$/) || [])[1];
  return ext ? EXT_TYPES[ext] || (/^[a-z][a-z0-9]{1,9}$/.test(ext) ? ext : null) : null;
}
const nameType = (n) => NAME_TYPES[String(n).toLowerCase()] || null;

// ---------- Converting one module ----------
// files: { main, meta, env } (texts; meta/env may be null). Returns { script, description, process, notes[] }.
function convertModule(files, { title, sourceUrl, origin }) {
  const notes = [];
  let script = files.main.replace(/\r\n?/g, "\n");
  const proc = (script.match(/^\s*process\s+([A-Za-z_]\w*)\s*\{/m) || [])[1];
  if (!proc) throw new Error("its main.nf has no process (subworkflows can't be imported as blocks)");
  if ((script.match(/^\s*process\s+\w+\s*\{/gm) || []).length > 1) throw new Error("its file has more than one process");
  const meta = readMetaYml(files.meta);

  // conda "${moduleDir}/environment.yml" -> the packages themselves
  script = script.replace(/^(\s*)conda\s+["'][^"'\n]*moduleDir[^"'\n]*["']\s*$/m, (_, sp) => {
    const pkgs = condaPackages(files.env);
    if (pkgs) return `${sp}conda '${pkgs}'`;
    notes.push("no environment.yml, so its conda line was removed (containers still work)");
    return `${sp}// conda: no environment.yml came with this module`;
  });

  // meta.<field> -> pbMeta(meta).<field>, so a plain sample name works as meta too
  let usesMeta = false;
  script = script
    .replace(/\$(meta\d*)\.(\w+)/g, (_, v, f) => { usesMeta = true; return `\${pbMeta(${v}).${f}}`; })
    .replace(/(?<![\w$.])(meta\d*)\.(\w+)/g, (_, v, f) => { usesMeta = true; return `pbMeta(${v}).${f}`; })
    .replace(/(?<![\w$.(])(meta\d*)\?\.(\w+)/g, (_, v, f) => { usesMeta = true; return `pbMeta(${v})?.${f}`; });

  // Every output needs an emit name (PipeBuilder connects outputs by name)
  let unnamed = 0;
  const outStart = script.search(/^\s*output:\s*$/m);
  if (outStart >= 0) {
    const outEnd = script.slice(outStart).search(/^\s*(when|script|shell|exec|stub):\s*$/m);
    const end = outEnd < 0 ? script.length : outStart + outEnd;
    const block = script.slice(outStart, end).replace(/^(\s*(?:tuple|path|val|file|env|stdout|eval)\b[^\n]*?)\s*$/gm, (line) =>
      (/\bemit\s*:/.test(line) || /^\s*output:/.test(line) ? line : `${line}, emit: output_${++unnamed}`));
    script = script.slice(0, outStart) + block + script.slice(end);
  }

  const header = [
    `// Imported into PipeBuilder from ${sourceUrl}`,
    "// Changes for PipeBuilder: meta.<field> goes through pbMeta() so a plain sample name works as meta" +
      (/^\s*conda '/m.test(script) ? ";\n// the conda line lists the packages from the module's environment.yml" : "") + ".",
  ];
  const helper = usesMeta ? [
    "",
    "// PipeBuilder's blocks pass a sample name where nf-core passes a meta map ([id: 'x', single_end: false]).",
    "// Either works: a name becomes [id: name, single_end: false]. Set single_end yourself for single-end reads.",
    "def pbMeta(m) {",
    "    return m instanceof Map ? m : [id: m == null ? 'sample' : m.toString(), single_end: false]",
    "}",
  ] : [];
  script = script.replace(/^(\s*process\s+[A-Za-z_]\w*\s*\{)/m, `${header.join("\n")}\n${helper.join("\n")}\n\n$1`);

  // ---- description.md ----
  const inputs = section(script, "input").map((line, i) => {
    const els = inputElements(line);
    const paths = els.filter((e) => e.q === "path" || e.q === "file");
    const vals = els.filter((e) => e.q === "val" || e.q === "each" || e.q === "env");
    const port = (paths[0] || vals[vals.length - 1] || { name: `input_${i + 1}` }).name;
    const mi = (n) => meta.inputs[n] || {};
    let type = paths.length ? typeFromPattern(mi(paths[0].name).pattern) || nameType(paths[0].name) || "any" : "any";
    if (paths.length === 2 && type === "bam" && /^(bai|crai|csi|index)$/i.test(paths[1].name)) type = "bam_indexed";
    const described = paths.length ? paths : vals;
    const optional = described.length > 0 && described.every((e) => mi(e.name).optional || /\(optional\)/i.test(mi(e.name).description || ""));
    const shape = els.length > 1 || /^\s*tuple\b/.test(line) ? `tuple(${els.map((e) => e.name).join(", ")})` : els[0]?.q === "val" ? "value" : "file";
    const desc = described.map((e) => mi(e.name).description).filter(Boolean).join("; ");
    return `- \`${port}\` (${type}${optional ? ", optional" : ""}): ${shape}.${desc ? ` ${clean(desc)}` : ""}` +
      (optional ? " Optional: leave it unconnected to pass nothing." : "");
  });
  const outputs = section(script, "output").map((line) => {
    const emit = (line.match(/\bemit\s*:\s*(\w+)/) || [])[1];
    const pat = (line.match(/\bpath\s*\(\s*(["'][^"']*["'])/) || line.match(/\bpath\s+(["'][^"']*["'])/) || [])[1];
    const versions = /\btopic\s*:\s*versions\b/.test(line) || /^versions/.test(emit) || /versions\.yml/.test(pat || "");
    const type = versions ? "versions" : nameType(emit) || typeFromPattern(pat) || "any";
    const els = inputElements(line.replace(/\beval\s*\(/g, "val("));
    const shape = /^\s*tuple\b/.test(line) ? `tuple(${els.map((e) => e.name).join(", ").replace(/\bmeta\b/, "meta") || "..."}${pat ? `, \`${pat.replace(/^["']|["']$/g, "")}\`` : ""})` : pat ? `\`${pat.replace(/^["']|["']$/g, "")}\`` : "value";
    const optional = /\boptional\s*:\s*true\b/.test(line);
    const d = meta.outputs[emit]?.description;
    return `- \`${emit}\` (${type}${optional ? ", optional" : ""}): ${versions ? "Software versions." : shape + "."}${d && !versions ? ` ${clean(d)}` : ""}`;
  }).filter((l) => !/^- `undefined`/.test(l));
  if (!outputs.length) throw new Error("its main.nf has no outputs");

  const description = [
    `# ${title}`,
    meta.description ? clean(meta.description) : `${origin} module ${proc}.`,
    `Imported from ${origin} (${sourceUrl}).` + (usesMeta ? " Its `meta` input may be a sample name (as other blocks pass) or an nf-core meta map; a name is treated as [id: name, single_end: false]." : ""),
    ...(meta.homepage ? [`Homepage: ${meta.homepage}`] : []),
    "",
    "## Input",
    ...(inputs.length ? inputs : ["- None"]),
    "",
    "## Output",
    ...outputs,
    "",
    "## Parameters",
    "- `ext.args` (string): Extra options for the tool, set in nextflow.config (process.withName) or by editing this block's script.",
    ...(/task\.ext\.prefix/.test(script) ? ["- `ext.prefix` (string): Output file name prefix (default: the sample name)."] : []),
    "",
  ].join("\n");
  if (!/^\s*stub:\s*$/m.test(script)) notes.push("it has no stub: section, so stub runs run its real command");
  return { script, description, process: proc, notes };
}
const clean = (s) => String(s).replace(/\s+/g, " ").replace(/`/g, "'").trim().replace(/([^.])$/, "$1.");

// ---------- Writing blocks into the project ----------
const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 64);
async function exists(p) { return fs.access(p).then(() => true, () => false); }
async function subdirs(dir) {
  return (await fs.readdir(dir, { withFileTypes: true }).catch(() => [])).filter((e) => e.isDirectory()).map((e) => e.name);
}
// Where a block of this name already is (blocks/<cat>/<name>), or null
async function findBlock(project, name) {
  for (const c of await subdirs(path.join(project, "blocks"))) {
    if (await exists(path.join(project, "blocks", c, name))) return c;
  }
  return null;
}
async function writeBlock(project, category, name, converted, { replace }) {
  const existing = await findBlock(project, name);
  if (existing && !replace) return { name, skipped: `already in blocks/${existing}/` };
  const cat = existing || category;
  const dir = path.join(project, "blocks", cat, name);
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(dir, "main.nf"), converted.script);
  await fs.writeFile(path.join(dir, "description.md"), converted.description);
  return { name, dir: `blocks/${cat}/${name}`, notes: converted.notes, updated: !!existing };
}

// ---------- The two imports ----------
async function importModule(project, src, { replace = true } = {}) {
  let modPath = src.path, files = null;
  for (const name of src.candidates || [src.name]) {
    const p = modPath || `modules/nf-core/${name}`;
    const main = await getText(raw(src, `${p}/main.nf`), { optional: true });
    if (main) { modPath = p; files = { main }; src.name = name; break; }
  }
  if (!files) {
    const tried = (src.candidates || [src.name]).join(" or ");
    throw new Error(`There's no nf-core module called ${tried}. Check the name on https://nf-co.re/modules.`);
  }
  [files.meta, files.env] = await Promise.all([
    getText(raw(src, `${modPath}/meta.yml`), { optional: true }),
    getText(raw(src, `${modPath}/environment.yml`), { optional: true }),
  ]);
  const rel = modPath.replace(/^modules\/(nf-core|local)\//, "");
  const isNfCore = src.owner === "nf-core";
  const title = `${isNfCore ? "nf-core" : `${src.owner}/${src.repo}`} ${rel}`;
  const url = `https://github.com/${src.owner}/${src.repo}/tree/${src.ref === "HEAD" ? "master" : src.ref}/${modPath}`;
  const converted = convertModule(files, { title, sourceUrl: url, origin: isNfCore ? "nf-core/modules" : `${src.owner}/${src.repo}` });
  const name = `${isNfCore ? "nfcore" : slug(src.repo)}_${slug(rel)}`.slice(0, 64);
  const r = await writeBlock(project, isNfCore ? "nf-core" : slug(`${src.owner}_${src.repo}`), name, converted, { replace });
  return { kind: "module", title, blocks: [{ ...r, title }], url };
}

// A pipeline repo: every module under modules/ (nf-core/<tool>[/<cmd>]/main.nf, local/<x>/main.nf or local/<x>.nf)
async function importPipeline(project, src, tree, { onProgress = () => {} } = {}) {
  const mods = [];
  for (const p of tree) {
    let m = p.match(/^modules\/(nf-core|[\w-]+)\/(.+)\/main\.nf$/);
    if (m) { mods.push({ path: p.slice(0, -"/main.nf".length), group: m[1], rel: m[2], file: p }); continue; }
    m = p.match(/^modules\/local\/([\w.-]+)\.nf$/);
    if (m) mods.push({ path: p, group: "local", rel: m[1], file: p, single: true });
  }
  if (!mods.length) throw new Error(`${src.owner}/${src.repo} has no modules/ folder with Nextflow processes in it.`);
  const pipe = slug(src.repo);
  const category = src.owner === "nf-core" ? `nf-core_${pipe}` : slug(`${src.owner}_${src.repo}`);
  const binFiles = tree.filter((p) => /^bin\/[^/]+$/.test(p)).map((p) => p.slice(4));
  const binUsed = new Set();
  let done = 0;
  const results = await mapLimit(mods, 8, async (mod) => {
    const title = mod.group === "nf-core" ? `nf-core ${mod.rel}` : `${src.repo} ${mod.rel}`;
    try {
      const dir = mod.single ? null : mod.path;
      const [main, metaY, env] = await Promise.all([
        getText(raw(src, mod.file)),
        dir ? getText(raw(src, `${dir}/meta.yml`), { optional: true }) : null,
        dir ? getText(raw(src, `${dir}/environment.yml`), { optional: true }) : null,
      ]);
      for (const b of binFiles) if (new RegExp(`(^|[\\s/'"])${b.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`).test(main)) binUsed.add(b);
      const url = `https://github.com/${src.owner}/${src.repo}/blob/${src.ref === "HEAD" ? "master" : src.ref}/${mod.file}`;
      const converted = convertModule({ main, meta: metaY, env }, { title, sourceUrl: url, origin: `${src.owner}/${src.repo}` });
      const name = (mod.group === "nf-core" ? `nfcore_${slug(mod.rel)}` : `${pipe}_${slug(mod.rel)}`).slice(0, 64);
      return { ...(await writeBlock(project, category, name, converted, { replace: mod.group !== "nf-core" })), title };
    } catch (err) {
      return { title, error: err.message };
    } finally {
      onProgress(++done, mods.length);
    }
  });

  // bin/ scripts the local modules call (kept if the project already has a file of that name)
  const binCopied = [], binKept = [];
  for (const b of binUsed) {
    const to = path.join(project, "bin", b);
    if (await exists(to)) { binKept.push(b); continue; }
    const text = await getText(raw(src, `bin/${b}`), { optional: true });
    if (text === null) continue;
    await fs.mkdir(path.join(project, "bin"), { recursive: true });
    await fs.writeFile(to, text.replace(/\r\n/g, "\n"), { mode: 0o755 });
    binCopied.push(b);
  }

  // Reference copies: how the pipeline wires its modules, and its settings for them
  const refDir = path.join(project, "nf-core", pipe);
  const refFiles = tree.filter((p) => /^(README\.md|nextflow\.config|main\.nf|conf\/modules\.config|conf\/base\.config|workflows\/[^/]+\.nf|subworkflows\/local\/[^/]+(\/main)?\.nf)$/.test(p));
  await mapLimit(refFiles, 8, async (p) => {
    const text = await getText(raw(src, p), { optional: true });
    if (text === null) return;
    const to = path.join(refDir, ...p.split("/"));
    await fs.mkdir(path.dirname(to), { recursive: true });
    await fs.writeFile(to, text);
  });
  return {
    kind: "pipeline", title: `${src.owner}/${src.repo}`, category, blocks: results,
    bin: { copied: binCopied, kept: binKept }, reference: refFiles.length ? `nf-core/${pipe}` : null,
    url: `https://github.com/${src.owner}/${src.repo}`,
  };
}

// Entry point: what the user typed -> blocks in the project
async function importSource(project, input, { onProgress } = {}) {
  if (!project) throw new Error("Open a project first: imported blocks are saved in its blocks/ folder.");
  const src = parseSource(input);
  if (src.kind === "module") return importModule(project, src);
  if (src.kind === "pipeline-or-module") {
    // nf-core/<name>: a pipeline if that repository exists, else a module
    const isPipeline = await getText(raw({ ...src }, "nextflow.config"), { optional: true }).catch(() => null);
    if (!isPipeline) return importModule(project, src.module);
    return importPipeline(project, src, await getTree(src), { onProgress });
  }
  const tree = await getTree(src);
  if (src.kind === "pipeline") return importPipeline(project, src, tree, { onProgress });
  // Any other GitHub link: a folder holding main.nf is one module; otherwise a repo with modules/ is a pipeline
  if (src.path) {
    const inside = tree.filter((p) => p.startsWith(`${src.path}/`));
    if (tree.includes(`${src.path}/main.nf`) && !inside.some((p) => /\/main\.nf$/.test(p) && p !== `${src.path}/main.nf`)) {
      return importModule(project, { ...src, kind: "module", name: path.posix.basename(src.path) });
    }
    if (/\.nf$/.test(src.path) && tree.includes(src.path)) {
      const main = await getText(raw(src, src.path));
      const title = `${src.repo} ${path.posix.basename(src.path, ".nf")}`;
      const converted = convertModule({ main }, { title, sourceUrl: `https://github.com/${src.owner}/${src.repo}/blob/${src.ref}/${src.path}`, origin: `${src.owner}/${src.repo}` });
      const r = await writeBlock(project, slug(`${src.owner}_${src.repo}`), `${slug(src.repo)}_${slug(path.posix.basename(src.path, ".nf"))}`.slice(0, 64), converted, { replace: true });
      return { kind: "module", title, blocks: [{ ...r, title }] };
    }
    throw new Error(`${src.path} in ${src.owner}/${src.repo} isn't a module folder (no main.nf in it).`);
  }
  return importPipeline(project, src, tree, { onProgress });
}

module.exports = { importSource, parseSource, convertModule, readMetaYml, condaPackages, typeFromPattern };
