# deepTools multiBigwigSummary

Measures the signal of several bigWig files in the same genome-wide bins and stores the result as one matrix, which plotCorrelation (and plotPCA) use to compare samples.
Give it all the bigWigs at once: keep just the files with .map, then gather them with .collect.
Homepage: https://deeptools.readthedocs.io/en/latest/content/tools/multiBigwigSummary.html

## Input
- `bigwigs` (any): A list of bigWig files, e.g. bamCoverage outputs through .map { id, bw -> bw } and .collect.

## Output
- `matrix` (npz): `bw_all.npz`, the compressed signal matrix.

## Parameters
- `mode` (string, default: bins): bins (whole genome) or BED-file (only the regions in --BED).
- `--binSize` (integer, default: 10000): Bin size in bases.
- `-p` (integer, default: task.cpus): Number of processors.
- `--outRawCounts` (path): Also write the counts as a tab-separated table.
- `ext.args` (string): Extra options, set in nextflow.config or by editing this block's script.
