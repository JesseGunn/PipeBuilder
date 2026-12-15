# deepTools plotHeatmap
Draws one heatmap row per region from a computeMatrix matrix (e.g. ChIP signal around every TSS), sorted by signal, with the average profile on top.
Homepage: https://deeptools.readthedocs.io/en/latest/content/tools/plotHeatmap.html

## Input
- `matrix` (deeptools_matrix): tuple(sample, matrix.gz) from deepTools computeMatrix.

## Output
- `plot` (png): tuple(sample, `<sample>_heatmap.png`). The image format comes from the file extension.

## Parameters
- `--colorMap` (string, default: RdYlBu): Matplotlib colour map, e.g. RdBu, Reds, viridis.
- `--zMin` / `--zMax` (number): Colour scale limits, e.g. -2 / 2 for a log2 ratio from bamCompare.
- `--whatToShow` (string, default: plot, heatmap and colorbar): 'plot, heatmap and colorbar', 'heatmap and colorbar', 'heatmap only' or 'plot and heatmap'.
- `--kmeans` (integer): Cluster the regions into this many groups.
- `--sortRegions` (string, default: descend): descend, ascend, no or keep.
- `--refPointLabel` (string, default: TSS): Label of the reference point (reference-point matrices).
- `--samplesLabel` (string): Names for the samples, in order, instead of the bigWig file names.
- `--plotTitle` (string): Title above the plot.
- `ext.args` (string): Extra options, set in nextflow.config or by editing this block's script.
