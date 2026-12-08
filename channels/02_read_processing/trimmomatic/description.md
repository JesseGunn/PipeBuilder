# Trimmomatic

Trims adapters and low-quality bases from Illumina reads. Uses single-end mode for one FASTQ per sample and paired-end mode for two, with the trimming steps from the Trimmomatic README.
Homepage: https://github.com/usadellab/Trimmomatic

## Input
- `reads` (fastq): tuple(sample, [R1] or [R1, R2]).

## Output
- `reads` (fastq): tuple(sample, trimmed reads): `<sample>_trimmed.fastq.gz`, or `<sample>_R1_trimmed.fastq.gz` + `<sample>_R2_trimmed.fastq.gz` for paired-end (reads that lost their mate are left out).
- `log` (txt): tuple(sample, `<sample>_trim.log`), Trimmomatic's summary (reads in, surviving, dropped), which MultiQC can read.

## Parameters
- `steps` (string, default single-end: ILLUMINACLIP:TruSeq3-SE.fa:2:30:10 LEADING:3 TRAILING:3 SLIDINGWINDOW:4:15 MINLEN:36): The README's example steps. Set ext.args to replace them.
- `steps` (string, default paired-end: ILLUMINACLIP:TruSeq3-PE.fa:2:30:10:2:True LEADING:3 TRAILING:3 MINLEN:36): The README's paired-end example.
- `-threads` (integer, default: task.cpus): Number of threads.
- `ILLUMINACLIP` (string): Adapter FASTA:seed mismatches:palindrome threshold:simple threshold. Bundled adapter files (TruSeq3-SE.fa, TruSeq3-PE.fa, NexteraPE-PE.fa, ...) are found by name.
- `MINLEN` (integer, default: 36): Drop reads shorter than this after trimming.
