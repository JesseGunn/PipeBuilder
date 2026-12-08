# FastQC

Runs quality-control checks on sequencing reads and writes an HTML report and a zip of results for each FASTQ file.
Works on short or long reads.
Homepage: https://www.bioinformatics.babraham.ac.uk/projects/fastqc/

## Input
- `reads` (fastq | fastq_long): tuple(sample, one or more FASTQ files).

## Output
- `html` (html): tuple(sample, `*_fastqc.html`), one report per FASTQ file.
- `zip` (zip): tuple(sample, `*_fastqc.zip`), the raw QC data per FASTQ file.

## Parameters
- `--threads` (integer, default: task.cpus): Number of files processed at the same time.
- `--nogroup` (flag): Show every base position separately instead of grouping positions in long reads.
- `--extract` (flag, default: off): Also unzip the results.
- `--memory` (integer, default: 512): Memory in MB per file.
- `ext.args` (string): Extra options, set in nextflow.config.
