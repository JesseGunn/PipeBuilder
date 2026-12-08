# deepTools computeMatrix

Collects the signal of a bigWig over a set of regions (e.g. genes from a BED file), scaled to a common length, ready for plotProfile or plotHeatmap.
The regions BED is shared by every sample, so pass it as a value channel (e.g. through .collect).
Homepage: https://deeptools.readthedocs.io/en/latest/content/tools/computeMatrix.html

## Input
- `bigwig` (bigwig): tuple(sample, bigWig), e.g. from bamCoverage.
- `regions` (bed): tuple(id, BED of regions), e.g. genes.

## Output
- `matrix` (deeptools_matrix): tuple(sample, `<sample>_matrix.gz`).

## Parameters
- `mode` (string, default: scale-regions): scale-regions (stretch each region to the same length) or reference-point (centre on a point such as the TSS).
- `--regionBodyLength` (integer, default: 1000): Length regions are scaled to (scale-regions).
- `-b` / `-a` (integer, default: 0 / 0): Bases before / after each region (reference-point defaults: 500 / 1500).
- `--referencePoint` (string, default: TSS): TSS, TES or center (reference-point mode).
- `--binSize` (integer, default: 10): Bin size in bases.
- `-p` (integer, default: task.cpus): Number of processors.
- `ext.args` (string): Extra options, set in nextflow.config or by editing this block's script.
