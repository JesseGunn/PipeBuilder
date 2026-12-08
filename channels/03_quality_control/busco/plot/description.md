# BUSCO Plot

Draws a bar chart of BUSCO's complete, fragmented and missing genes using `busco --plot` (BUSCO v6, Matplotlib).
Homepage: https://busco.ezlab.org/busco_userguide.html

## Input
- `results` (busco_dir): tuple(sample, BUSCO results directory) from the BUSCO block.

## Output
- `plot` (png): tuple(sample, `busco_figure.png`).

## Parameters
- `--plot` (path): Folder holding the `short_summary.*.json` files to plot. The module collects them for you.
