// PipeBuilder - Copyright (c) 2026 Jesse Gunn. All rights reserved. Proprietary; see LICENSE.txt.
//
// Reads a block's description.md. Shared by the app (main.js) and tools/build-llm-guide.js, so the LLM
// guide always describes the format the app actually reads.
//
// description.md must have this shape (the three ## sections are required):
//
//   # Tool Name                        <- block label
//   Free text summary...
//   ## Input
//   - `name` (type): what it is         <- one line per input port; "type" is used to match blocks.
//                                          Alternatives are written (fastq | fastq_long).
//                                          A source block (e.g. a samplesheet) lists "- None".
//   ## Output
//   - `name` (type): what it is         <- one line per output port; at least one
//   ## Parameters
//   - `--flag` (kind, default: x): what it does
const REQUIRED_SECTIONS = ["Input", "Output", "Parameters"];
const ITEM_RE = /^\s*[-*]\s+`([^`]+)`\s*\(([^)]*)\)\s*:?\s*(.*)$/;

function parseDescription(md) {
  const heading = md.match(/^#\s+(.+)$/m);
  const sections = {};
  let current = null;
  const summary = [];
  for (const line of md.split(/\r?\n/)) {
    const h2 = line.match(/^##\s+(.+?)\s*$/);
    if (h2) { current = h2[1].toLowerCase(); sections[current] = []; continue; }
    if (current) sections[current].push(line);
    else if (!/^#\s/.test(line) && line.trim()) summary.push(line.trim());
  }
  const items = (lines = []) => lines.map((l) => l.match(ITEM_RE)).filter(Boolean)
    .map(([, name, meta, text]) => {
      const types = meta.split(",")[0].split("|").map((t) => t.trim().toLowerCase()).filter(Boolean);
      // "(fasta, optional)": an input that may be left unconnected (see runner.js inputDefault)
      const optional = meta.split(",").slice(1).some((x) => /^\s*optional\s*$/i.test(x));
      return { name, meta: meta.trim(), types, type: types.join(" | "), text: text.trim(), optional };
    });

  const errors = [];
  for (const s of REQUIRED_SECTIONS) {
    if (!sections[s.toLowerCase()]) errors.push(`Missing "## ${s}" section`);
  }
  const inputs = items(sections.input);
  const outputs = items(sections.output);
  const parameters = items(sections.parameters);
  const saysNone = (lines = []) => lines.some((l) => /^\s*[-*]\s*none\b/i.test(l));
  if (sections.input && !inputs.length && !saysNone(sections.input)) {
    errors.push('"## Input" needs one line per input like: - `reads` (fastq): ...  (or "- None" for a source block)');
  }
  if (sections.output && !outputs.length) errors.push('"## Output" needs at least one item like: - `bam` (bam): ...');
  return { label: heading ? heading[1].trim() : null, summary: summary.join(" "), inputs, outputs, parameters, errors };
}

module.exports = { parseDescription };
