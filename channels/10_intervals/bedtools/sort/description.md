# bedtools sort

Sorts a BED or bedGraph file by chromosome, then start position. bedtools merge, bedGraphToBigWig and many other tools need sorted intervals. The output keeps the input's extension.
Homepage: https://bedtools.readthedocs.io/en/latest/content/tools/sort.html

## Input
- `intervals` (bed | bedgraph): tuple(id, BED or bedGraph).

## Output
- `sorted` (bed | bedgraph): tuple(id, `<id>.sorted.<ext>`).

## Parameters
- `-g` (path): Sort chromosomes in the order of this genome (sizes) file instead of alphabetically.
- `-sizeA` / `-sizeD` (flag): Sort by interval size, ascending / descending.
- `ext.args` (string): Extra options, set in nextflow.config or by editing this block's script.
