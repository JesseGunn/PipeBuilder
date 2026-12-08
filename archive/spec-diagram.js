// ARCHIVED: the pipeline diagram for specifications.md (taken out of app.js on 2026-11-23).
// Not loaded by the app and not packed into the exe (package.json "build.files" doesn't list archive/).
//
// What it did: drew the grid as a mermaid flowchart in a "# Pipeline Diagram" section of each
// project's specifications.md. Files and values were slanted boxes, steps rectangles, published results
// cylinders; arrow labels gave the output used (for blocks with several outputs) and any channel
// operators passed through (.map .collect ...). The Markdown viewer in app.js still draws ```mermaid
// blocks, so the diagram shows as a picture when it is put back.
//
// To put it back in app.js (specifications.md section):
//   1. Paste mmLabel and specDiagram below next to specSteps(). They use helpers that are still in
//      app.js: flowOrder, realSources, stepName, PASS_OPS, blockType, ins.
//   2. Add "diagram" to the front of SPEC_SECTIONS:
//        const SPEC_SECTIONS = ["diagram", "steps", "environment", "resources"];
//   3. In buildSpec, put DIAGRAM_SECTION (below) back between the Objective and "# Pipeline Steps",
//      and change the header note back to "The diagram and the three tables ...".
//   4. In updateSpec, remove the lines that strip an old "# Pipeline Diagram" section, and bring back the
//      date check so saving doesn't rewrite the file just for the date:
//        const undated = (s) => s.replace(/from the grid on \d{4}-\d{2}-\d{2}/, "");
//        if (undated(text) === undated(existing)) return { unchanged: true };

const mmLabel = (s) => String(s).replace(/"/g, "#quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function specDiagram() {
  const lines = ["```mermaid", "flowchart TD"];
  const order = flowOrder();
  const node = (b) => `b${b.id}`;
  const shown = order.filter((b) => !PASS_OPS(blockType(b)) && blockType(b).op !== "publish");
  if (!shown.length) lines.push('    empty["No blocks on the grid yet"]');
  for (const b of shown) {
    const t = blockType(b);
    if (t.op === "file") lines.push(`    ${node(b)}[/"${mmLabel(b.props.outName)}<br/>${mmLabel(b.props.path || "")}"/]`);
    else if (t.op === "value") lines.push(`    ${node(b)}[/"${mmLabel(b.props.outName)}<br/>${mmLabel(b.props.value ?? "")}"/]`);
    else lines.push(`    ${node(b)}["${mmLabel(stepName(b))}"]`);
  }
  const edge = (src, to) => {
    const st = blockType(src.block);
    const parts = [];
    if (!st.custom && st.outputs.length > 1) parts.push(st.outputs[src.out].name);
    parts.push(...src.ops);
    const label = parts.join(" ").replace(/[|"]/g, "");
    return `    ${node(src.block)} -->${label ? `|${label}|` : ""} ${to}`;
  };
  const edges = new Set();
  for (const b of order) {
    const t = blockType(b);
    if (PASS_OPS(t)) continue;
    if (t.op === "publish") {
      (b.props.slots || []).forEach((slot, k) => {
        const id = `p${b.id}_${k}`;
        lines.push(`    ${id}[("${mmLabel(`results/${slot.path || slot.name}`)}")]`);
        for (const s of realSources(b, k)) edges.add(edge(s, id));
      });
      continue;
    }
    ins(b).forEach((_, i) => { for (const s of realSources(b, i)) edges.add(edge(s, node(b))); });
  }
  lines.push(...edges, "```");
  return lines.join("\n");
}

// The buildSpec lines that made the section (inside buildSpec, where `section` and `steps` are defined:
//   const steps = blocks.filter((b) => !blockType(b).custom).length;
//   const section = (k, body) => `${specStart(k)}\n${body}\n${specEnd(k)}`;)
const DIAGRAM_SECTION = `
    "# Pipeline Diagram",
    "",
    section("diagram", \`_\${steps} step\${steps === 1 ? "" : "s"}, from the grid on \${new Date().toISOString().slice(0, 10)}. \` +
      "Files and values are slanted boxes; published results are cylinders. Labels on arrows name the output used and any channel operators._\\n\\n" +
      specDiagram()),
    "",
`;
