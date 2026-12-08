# minimap2 Index

Builds a minimap2 index (`.mmi`) from a FASTA. Optional: minimap2 Align also takes the FASTA directly, but with many samples a prebuilt index saves time.
The index is built for one preset (`-x`); use the same preset in minimap2 Align. The module uses map-ont (Oxford Nanopore reads).
Homepage: https://github.com/lh3/minimap2

## Input
- `reference` (fasta): tuple(id, FASTA) to index.

## Output
- `index` (minimap2_index): tuple(id, `<id>.mmi`).

## Parameters
- `-x` (string, default in this module: map-ont): Preset: map-ont, map-pb, map-hifi, sr (short reads), splice (RNA), asm5 (assemblies). Setting ext.args replaces it.
- `-t` (integer, default: task.cpus): Number of threads.
- `ext.args` (string): Extra options, set in nextflow.config or by editing this block's script.
