# cutadapt

Removes adapter sequences (and optionally primers or poly-A tails) from reads. Unlike fastp or Trim Galore it doesn't guess the adapter: the module cuts the Illumina TruSeq adapter unless you set your own.
Uses paired-end mode (-o/-p) when a sample has two FASTQ files. MultiQC reads the log.
Homepage: https://cutadapt.readthedocs.io/

## Input
- `reads` (fastq): tuple(sample, [R1] or [R1, R2]).

## Output
- `reads` (fastq): tuple(sample, `<sample>.trim.fastq.gz`, or `<sample>_R1.trim.fastq.gz` + `<sample>_R2.trim.fastq.gz` for paired-end).
- `log` (txt): tuple(sample, `<sample>.cutadapt.log`), cutadapt's report.

## Parameters
- `-a` (string, default in this module: AGATCGGAAGAGC): 3' adapter on read 1. Setting ext.args replaces the module's adapters.
- `-A` (string, default in this module: AGATCGGAAGAGC): 3' adapter on read 2 (paired-end).
- `-q` (integer): Trim low-quality 3' ends below this score.
- `-m` (integer): Drop reads shorter than this after trimming.
- `--cores` (integer, default: task.cpus): Worker threads.
- `ext.args` (string): Extra options, set in nextflow.config or by editing this block's script.
