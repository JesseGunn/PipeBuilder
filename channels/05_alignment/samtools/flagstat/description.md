# SAMtools Flagstat

Counts alignments by flag (mapped, properly paired, duplicates, secondary, ...) to summarise how well reads aligned. MultiQC reads its output.
Homepage: https://www.htslib.org/doc/samtools-flagstat.html

## Input
- `bam` (bam): tuple(sample, BAM).

## Output
- `stats` (flagstat): tuple(sample, `<sample>_flagstat.txt`).

## Parameters
- `-@` (integer, default: task.cpus): Extra threads for reading the BAM.
- `-O` (string, default: default): Output format: default (plain text), json or tsv.
- `ext.args` (string): Extra options, set in nextflow.config or by editing this block's script.
