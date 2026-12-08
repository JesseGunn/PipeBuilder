# Trim Galore

Trims adapters and low-quality bases. It detects the adapter type (Illumina, Nextera, small RNA, BGI) from the first reads, so it usually needs no settings. Version 2 is a single fast program with the same options and file names as the original.
Uses paired-end mode (`--paired`) when a sample has two FASTQ files. MultiQC reads the trimming reports.
Homepage: https://github.com/FelixKrueger/TrimGalore

## Input
- `reads` (fastq): tuple(sample, [R1] or [R1, R2]).

## Output
- `reads` (fastq): tuple(sample, `<sample>_trimmed.fq.gz`, or `<sample>_val_1.fq.gz` + `<sample>_val_2.fq.gz` for paired-end).
- `log` (txt): tuple(sample, `*_trimming_report.txt`), one report per input file.

## Parameters
- `--cores` (integer, default: task.cpus): Worker threads.
- `-q` (integer, default: 20): Trim low-quality ends below this Phred score.
- `--length` (integer, default: 20): Drop reads shorter than this after trimming.
- `--illumina` / `--nextera` / `--small_rna` (flag): Force an adapter type instead of auto-detecting it.
- `--fastqc` (flag): Also write FastQC reports for the trimmed reads.
- `--rrbs` (flag): RRBS (MspI) bisulfite libraries.
- `ext.args` (string): Extra options, set in nextflow.config or by editing this block's script.
