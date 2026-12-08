# SAMtools Stats

Collects detailed statistics from a BAM: reads mapped, error rate, insert sizes, coverage and base quality distributions. More detailed than Flagstat; MultiQC reads it.
Homepage: https://www.htslib.org/doc/samtools-stats.html

## Input
- `bam` (bam): tuple(sample, BAM).

## Output
- `stats` (samtools_stats): tuple(sample, `<sample>.stats`).

## Parameters
- `--threads` (integer, default: task.cpus): Extra threads for reading the BAM.
- `--reference` (path): Reference FASTA, for the mismatch rate (and needed for CRAM).
- `--target-regions` (path): Only count reads in these regions (BED or tab file).
- `ext.args` (string): Extra options, set in nextflow.config or by editing this block's script.
