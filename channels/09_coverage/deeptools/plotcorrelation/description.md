# deepTools plotCorrelation

Plots how similar samples are, from a multiBigwigSummary (or multiBamSummary) matrix. Replicates of the same condition should correlate strongly.
deepTools requires a correlation method and a plot type (they have no default). This module uses Spearman and a heatmap, as in the deepTools documentation's example.
Homepage: https://deeptools.readthedocs.io/en/latest/content/tools/plotCorrelation.html

## Input
- `matrix` (npz): The .npz matrix from deepTools multiBigwigSummary.

## Output
- `plot` (png): `correlation_plot.png`.

## Parameters
- `--corMethod` (string, required, used here: spearman): spearman or pearson.
- `--whatToPlot` (string, required, used here: heatmap): heatmap or scatterplot.
- `--skipZeros` (flag): Ignore bins with zero signal in every sample.
- `--plotNumbers` (flag): Print the correlation values on the heatmap.
- `--outFileCorMatrix` (path): Also write the correlation matrix as a table.
- `ext.args` (string): Extra options, set in nextflow.config or by editing this block's script.
