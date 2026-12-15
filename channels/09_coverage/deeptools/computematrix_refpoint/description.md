# deepTools computeMatrix (reference-point)
Collects bigWig signal in a window around one point of every region (the TSS of each gene by default), ready for plotHeatmap or plotProfile.
To show several samples side by side in one heatmap, give a list of bigWigs, e.g. map to the file, collect, then map `{ bws -> tuple('all', bws) }`.
The regions BED is shared by every sample, so pass it as a value channel (e.g. through .collect).
Homepage: https://deeptools.readthedocs.io/en/latest/content/tools/computeMatrix.html

## Input
- `bigwig` (bigwig): tuple(sample, bigWig or list of bigWigs), e.g. from bamCoverage or bamCompare.
- `regions` (bed): tuple(id, BED of regions), e.g. genes.

## Output
- `matrix` (deeptools_matrix): tuple(sample, `<sample>_matrix.gz`).
- `sorted_regions` (bed): tuple(sample, `<sample>_sorted_regions.bed`), the regions in the order they are plotted.

## Parameters
- `--referencePoint` (string, default: TSS): TSS, TES or center. Set in the default ext.args.
- `-b` / `-a` (integer, default: 1000 / 1000): Bases before / after the reference point. Set in the default ext.args.
- `--skipZeros` (flag): Drop regions with no signal. Set in the default ext.args.
- `--binSize` (integer, default: 10): Bin size in bases.
- `--missingDataAsZero` (flag): Treat missing data as 0 instead of leaving it out.
- `-p` (integer, default: task.cpus): Number of processors.
- `ext.args` (string, default: --referencePoint TSS -b 1000 -a 1000 --skipZeros): Extra options; setting it replaces the whole default, so repeat any of those you still want.
