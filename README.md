# PipeBuilder

A Windows desktop app for building Nextflow pipelines visually: drag tool blocks onto a grid, connect them,
and PipeBuilder writes `main.nf` and the modules, then runs them (stub runs in Docker, real runs on a remote
host such as an HPC cluster over SSH).

## Run it from source

You need **Windows 10 or 11**, **[Node.js](https://nodejs.org) 20 or newer** (tested with 24) and **git**.

```powershell
git clone https://github.com/JesseGunn/PipeBuilder.git
cd PipeBuilder
npm install
npm start
```

The first `npm start` downloads Electron (about 100 MB), so it takes a minute longer than later starts.

Optional, for running pipelines:
- **Docker Desktop**: for stub runs on this computer.
- **A remote Linux host with Nextflow** (e.g. an HPC login node you can `ssh` to): for real runs. Log in from
  the app's Terminal panel; PipeBuilder never stores passwords or keys.

## Other commands

- `npm run start:demo`: start the locked-down demo version.
- `npm run dist`: build the Windows installer and portable `.exe` into `dist/`.
- `npm run llm-guide`: regenerate `LLM_GUIDE.md` after adding or changing blocks in `channels/`.

## Layout

- `main.js`, `preload.js`, `runner.js`, `remote.js`, `terminal.js`: Electron main process.
- `app.js`, `index.html`, `styles.css`: the app window.
- `channels/`: the built-in blocks (`main.nf` + `description.md` each). `pipelines/`: pre-made pipelines.
- `specifications.md`: the full design notes. `LLM_GUIDE.md`: the block format, condensed.

Copyright © 2026 Jesse Gunn. All rights reserved. The source is published so you can read it, and clone and run it to try PipeBuilder out; it is not open source. See `LICENSE.txt` for what is and isn't allowed.
