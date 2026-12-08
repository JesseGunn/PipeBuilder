# bedtools merge

Combines overlapping (or close, with -d) intervals into single intervals, e.g. to turn many peaks into a set of regions. The BED must be sorted (bedtools sort).
Homepage: https://bedtools.readthedocs.io/en/latest/content/tools/merge.html

## Input
- `bed` (bed): tuple(id, sorted BED).

## Output
- `bed` (bed): tuple(id, `<id>.merged.bed`).

## Parameters
- `-d` (integer, default: 0): Also merge intervals this many bases apart.
- `-s` (flag): Only merge intervals on the same strand.
- `-c` / `-o` (string): Columns to summarise and how (e.g. -c 5 -o mean).
- `ext.args` (string): Extra options, set in nextflow.config or by editing this block's script.
