# deepTools plotProfile

Draws the average signal profile across the regions in a computeMatrix matrix, e.g. ChIP signal over gene bodies.
Homepage: https://deeptools.readthedocs.io/en/latest/content/tools/plotProfile.html

## Input
- `matrix` (deeptools_matrix): tuple(sample, matrix.gz) from deepTools computeMatrix.

## Output
- `plot` (png): tuple(sample, `<sample>_signal_coverage.png`). The image format comes from the file extension.

## Parameters
- `--perGroup` (flag): One plot per group of regions instead of per sample.
- `--plotType` (string, default: lines): lines, fill, se, std, overlapped_lines or heatmap.
- `--outFileNameData` (path): Also write the plotted values as a table.
- `ext.args` (string): Extra options, set in nextflow.config or by editing this block's script.
