// PipeBuilder - Copyright (c) 2026 Jesse Gunn. All rights reserved. Proprietary; see LICENSE.txt.
//
// Builds the demo edition (npm run dist:demo) into dist-demo/.
// The demo only ships the blocks used by the Bacterial genome assembly pipeline and that pipeline
// itself, so the other blocks aren't inside the exe at all. "pipebuilderDemo": true in its
// package.json turns on demo mode (see main.js).
const fs = require("fs");
const path = require("path");
const builder = require("electron-builder");
const pkg = require("./package.json");

const DEMO_PIPELINE = "bacterial_genome_assembly";
const graph = JSON.parse(fs.readFileSync(path.join(__dirname, "pipelines", DEMO_PIPELINE, "pipeline.json"), "utf8"));
// "samtools/sort" -> channels/*/samtools/sort/**, "fastqc" -> channels/*/fastqc/**
const modules = [...new Set(graph.blocks.map((b) => b.module).filter((m) => !m.startsWith("custom:")))];
const channelFiles = modules.map((m) => `channels/*/${m}/**/*`);

const files = [
  ...pkg.build.files.filter((f) => !f.startsWith("channels/") && !f.startsWith("pipelines/")),
  ...channelFiles,
  `pipelines/${DEMO_PIPELINE}/**/*`,
];

console.log(`Demo build: ${modules.length} channel modules (${modules.join(", ")}) and pipelines/${DEMO_PIPELINE}`);

builder.build({
  win: ["nsis", "portable"],
  config: {
    ...pkg.build,
    appId: "com.pipebuilder.demo",
    productName: "PipeBuilder Demo",
    files,
    extraMetadata: { pipebuilderDemo: true },
    directories: { output: "dist-demo" },
    nsis: { ...pkg.build.nsis, artifactName: "PipeBuilder-Demo-${version}-Setup.exe" },
    portable: { artifactName: "PipeBuilder-Demo-${version}-Portable.exe" },
  },
}).then(
  (out) => console.log(`Built:\n${out.join("\n")}`),
  (err) => { console.error(err); process.exit(1); },
);
