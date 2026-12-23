# AI Usage Statement: PipeBuilder

**Project owner:** Jesse Gunn
**AI tool:** Claude Code (Anthropic), Claude desktop app, model `claude-opus-5-5`
**Period:** 20–26 Nov 2026, in two Claude Code sessions plus 3 research sub-agents
**Basis:** compiled by Claude from the saved session transcripts (requests, commands run, web pages fetched). Where something can't be confirmed from them, this says so.

## Summary

- **Jesse:** came up with the app and its design. Made every feature request and decision, supplied example pipelines from Jesse's own earlier projects, tested the app and gave feedback.
- **Claude:** wrote the app's code, block library, pipelines, templates and docs, prompted by those requests. Jesse directed, reviewed and tested it but didn't hand-write the app code. In one case Jesse fixed a local Docker Desktop problem directly ("I'll fix it myself").
- **No code was copied from other projects into the app's own code.** The only outside code bundled is three open-source libraries in `vendor/`, plus Electron. Their licences are kept (see Sources).

## What Claude did (shorthand, by date)

| Date | Request (paraphrased) | What Claude did |
|---|---|---|
| 20 Nov | VS Code-like desktop app: file manager left, tools right, grey grid centre | Electron app skeleton: main.js, preload.js, index.html, styles.css, app.js |
| 20 Nov | Make an exe | electron-builder config (NSIS installer + portable exe) |
| 20 Nov | File → New Project (Nextflow layout) | Dialog that creates main.nf, modules/, bin/, data/ |
| 20 Nov | Reopen last project; "pre-modules" tab; draggable blocks with ports | Settings file; block palette; canvas blocks; drag-to-connect |
| 20 Nov | Blocks as folders (description + main.nf); sleeker blocks; type-checked connections; per-block script editing | `description.md` parser with required Input/Output/Parameters sections; type matching; right-click script tabs |
| 20 Nov | Navigation controls, pinned Pipeline tab, file tabs, stubs | Pan/zoom controls; tabs; `stub:` sections in every module |
| 20–21 Nov | Rename to Channels; build blocks from the EXAMPLES projects; Pre-made pipelines tab | Generalised the example modules into channel blocks (tool docs checked online, see Sources); category folders; 2 pre-made pipelines with READMEs |
| 21 Nov | Local stub run; Docker connection | `runner.js`: writes main.nf + modules/ and runs `nextflow run -stub` in Docker (`nextflow/nextflow:25.04.6` image) |
| 21 Nov | Triangle ports, circular `.map` blocks; rebuild a pre-made pipeline with `.map` steps | Custom channel-operator blocks (File, Value, .map, .splitCsv, .flatMap, Publish, …); that pipeline redone step by step from Jesse's original workflow |
| 21 Nov | Remove unused channels; search; add more example modules at default settings | Channel clean-up; search box; ChIP-seq blocks (HOMER, deepTools, bedtools, …) |
| 21 Nov | Save button; group packages into folders | Save/Open pipeline (`pipebuilder.json`); package sub-folders |
| 21 Nov | Shareable exe | Built the exe |
| 23 Nov | Connect to nf-core instead of hand-written modules | Built an nf-core catalogue (downloaded the nf-core/modules repo). **Removed at Jesse's request the same day: none of it is in the app.** |
| 23 Nov | Most-used nf-core tools; add them as blocks; Docker vs conda | Counted module use across 138 nf-core pipelines (their `modules.json` files) to pick tools; wrote 42 new blocks; added conda + container lines to all 74 blocks |
| 23 Nov | Users can make custom blocks | "New block" dialog with conda/BioContainers lookup; saves to `<project>/blocks/` |
| 23 Nov | specifications.md per project (format based on one of Jesse's earlier projects) | Auto-generated Objective + Pipeline / Environment / Resources tables. A Mermaid diagram was added, then removed on request (code kept in `archive/spec-diagram.js`) |
| 23 Nov | Cleaner Markdown viewing | Markdown preview with a table of contents (uses marked + DOMPurify + mermaid) |
| 24 Nov | "Bins" tab for Python, based on an example's Python | Script editor for `bin/`; templates; "Make block" from argparse. Circos template adapted from an example notebook |
| 26 Nov | Save pipeline to pre-made pipelines; demo version; make it proprietary | Save-to-pre-made dialog; demo edition (`npm run start:demo`, `build-demo.js`); `LICENSE.txt`, copyright headers, About box |
| 26 Nov | This statement | This file |

## Sources: where code and content came from

### App code
`main.js`, `preload.js`, `runner.js`, `app.js`, `index.html`, `styles.css`, `build-demo.js`, `archive/spec-diagram.js`:
- Written by Claude for this project, following Jesse's requests.
- No outside source code was copied in.
- It uses the standard Electron and Node.js APIs.

### Third-party code bundled with the app (unchanged, licences kept)

| Component | Version | Obtained from | Licence |
|---|---|---|---|
| Electron | 45.4.1 | npm | MIT |
| electron-builder (build tool only, not shipped) | 26.18.0 | npm | MIT |
| marked (`vendor/marked.umd.js`) | 15.0.12 | npm | MIT (`vendor/LICENSE-marked.md`) |
| DOMPurify (`vendor/purify.min.js`) | 3.2.6 | npm | Apache-2.0 or MPL-2.0 (`vendor/LICENSE-dompurify.txt`) |
| mermaid (`vendor/mermaid.min.js`) | 11.4.1 | npm | MIT (`vendor/LICENSE-mermaid.txt`) |
| xterm.js (`vendor/xterm/`) | see `vendor/xterm/` | npm | MIT (`vendor/xterm/LICENSE-xterm.txt`) |
| node-pty | see `package.json` | npm | MIT |

### Channel blocks (`channels/`)

**Blocks from Jesse's own earlier pipelines.** These are generalised versions of modules from three of Jesse's own Nextflow projects (kept locally in `EXAMPLES/`, not part of this repository). Claude edited them to be general, use default settings, and add stubs, and wrote their `description.md` files.
- Genome assembly project: bowtie2, BUSCO, FastQC, Filtlong, Flye, NCBI Datasets, Pilon, Prokka, QUAST, samtools
- RNA-seq project: STAR, VERSE, MultiQC, FastQC
- ChIP-seq project: bedtools, bowtie2, deepTools, HOMER, MultiQC, samtools, Trimmomatic

**42 blocks added on 23 Nov** (fastp, Trim Galore, cutadapt, BWA, minimap2, bcftools, GATK4, mosdepth, …):
- Written by Claude from its general knowledge of each tool's command line.
- They follow the usual Nextflow/nf-core module style (`task.ext.args`, `process_*` labels, `emit:` names), so they may look like nf-core modules. No nf-core files were copied into them.
- nf-core was used only to decide *which* tools to add, by counting usage in `nf-co.re/pipelines.json` and each pipeline's `modules.json`.

**Parameter defaults and port descriptions** were checked against official tool documentation fetched during the sessions. Main pages:
- samtools: htslib.org docs
- Bowtie2 and BWA: their manuals
- BUSCO: user guide, plus `BuscoPlot.py` from its GitLab repo
- Flye: USAGE.md
- Filtlong, Prokka, Pilon (wiki), QUAST (manual): GitHub repos and manuals
- STAR: manual and `parametersDefault`
- VERSE: manual and source
- MultiQC: docs.seqera.io
- Trim Galore: trimgalore.com, GitHub guide, Ubuntu man page
- Trimmomatic: usadellab GitHub and website
- deepTools: readthedocs and `parserCommon.py`
- HOMER: homer.ucsd.edu, via web.archive.org
- bedtools: readthedocs
- NCBI Datasets: ncbi.nlm.nih.gov docs
- FastQC: its GitHub wrapper script

**Software versions and containers:**
- Versions were looked up with the Anaconda API (bioconda / conda-forge).
- Single-tool images: BioContainers on quay.io (tags looked up with the quay.io API).
- Multi-tool images: built with Seqera Wave (community.wave.seqera.io).
- All images were checked to exist.

### Pre-made pipelines (`pipelines/`)

- **`read_qc`:** a generic FastQC + fastp + MultiQC pipeline built by Claude from PipeBuilder blocks (22 Dec). `stub_samplesheet.csv` is made-up example data.
- The earlier pre-made pipelines, which were rebuilt from Jesse's own projects, were removed before the repository was made public.

### Other content

- **Circos-plot Python template (Bins tab):** adapted by Claude from the pyCirclize code in a report notebook from one of Jesse's own earlier projects. It was turned into a command-line script; the plotting logic is the same.
- **"Basic" Python template:** written by Claude.
- **specifications.md format:** loosely follows a `specifications.md` from one of Jesse's own earlier projects.
- **LICENSE.txt:** a standard proprietary-licence template written by Claude. It is not legal advice.

### Research sub-agents (Claude)

Three research sub-agents read tool documentation for default settings:
- STAR / VERSE / MultiQC
- the ChIP-seq tools
- a check of the bioinformatics tool docs

Their findings were used for block defaults and descriptions.

## Things to note

- The `EXAMPLES/` projects are Jesse's own and are not included in this repository. Any starter code they were built on can't be identified from the transcripts.
- The nf-core catalogue (23 Nov) downloaded the nf-core/modules repository (MIT licence). That feature, its code and its download cache were all deleted the same day. None of it is in PipeBuilder now. (The later **nf-core** import button is different: it downloads a module or pipeline the user names from GitHub into their own project at run time; no nf-core code is bundled with the app.)
- Testing: Claude tested features by driving the running app (Chrome DevTools Protocol), and with Nextflow stub runs and container runs in Docker. Jesse tested the app by hand.
