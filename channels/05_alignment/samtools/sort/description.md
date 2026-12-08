# SAMtools Sort

Sorts a BAM by coordinate. Most downstream tools need sorted alignments; connect SAMtools Index after it when a tool also needs the .bai index.
Homepage: https://www.htslib.org/doc/samtools-sort.html

## Input
- `bam` (bam): tuple(sample, BAM).

## Output
- `bam` (bam): tuple(sample, `<sample>.sorted.bam`), sorted by coordinate.

## Parameters
- `-@` (integer, default: task.cpus): Extra threads for sorting.
- `-m` (string, default: 768M): Memory per thread.
- `-n` (flag): Sort by read name instead of coordinate.
- `-T` (string): Prefix for temporary files.
- `ext.args` (string): Extra options, set in nextflow.config or by editing this block's script.
