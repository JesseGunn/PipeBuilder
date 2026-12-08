# Picard MarkDuplicates

Finds reads that are copies of the same DNA fragment (PCR or optical duplicates) and flags them, so variant callers and coverage tools can ignore them. The duplication rate in the metrics file is a useful QC number; MultiQC reads it.
The BAM must be sorted by coordinate (SAMtools Sort). Index the output with SAMtools Index if the next tool needs it.
Homepage: https://broadinstitute.github.io/picard/command-line-overview.html#MarkDuplicates

## Input
- `bam` (bam): tuple(sample, coordinate-sorted BAM).

## Output
- `bam` (bam): tuple(sample, `<sample>.markdup.bam`), duplicates flagged (0x400).
- `metrics` (picard_metrics): tuple(sample, `<sample>.markdup.metrics.txt`).

## Parameters
- `--REMOVE_DUPLICATES` (flag, default: false): Drop duplicates instead of flagging them.
- `--OPTICAL_DUPLICATE_PIXEL_DISTANCE` (integer, default: 100): Use 2500 for patterned flow cells (NovaSeq, HiSeq X).
- `--ASSUME_SORT_ORDER` (string, default in this module: coordinate): Sort order of the input.
- Java memory (default: 85% of task.memory when set): Passed as -Xmx.
- `ext.args` (string): Extra options, set in nextflow.config or by editing this block's script.
