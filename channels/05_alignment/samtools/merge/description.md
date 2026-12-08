# SAMtools Merge

Combines several BAM files of one sample (e.g. one per lane or run) into one. Group the BAMs by sample first (e.g. .groupTuple). If the inputs are coordinate-sorted, the merged BAM is too.
Homepage: https://www.htslib.org/doc/samtools-merge.html

## Input
- `bams` (bam): tuple(sample, [BAM files]).

## Output
- `bam` (bam): tuple(sample, `<sample>.merged.bam`).

## Parameters
- `--threads` (integer, default: task.cpus): Extra threads for compression.
- `-n` (flag): Inputs are sorted by read name.
- `-c` / `-p` (flag): Combine read-group / program headers with the same ID instead of renaming them.
- `ext.args` (string): Extra options, set in nextflow.config or by editing this block's script.
