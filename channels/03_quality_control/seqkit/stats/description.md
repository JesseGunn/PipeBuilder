# seqkit stats

Summarises FASTQ or FASTA files: number of sequences, total and average length, N50, GC content and quality. Quick to run before and after trimming or on an assembly.
Homepage: https://bioinf.shenwei.me/seqkit/usage/#stats

## Input
- `sequences` (fastq | fastq_long | fasta): tuple(sample, one or more FASTQ/FASTA files).

## Output
- `stats` (tsv): tuple(sample, `<sample>.seqkit_stats.tsv`), one row per file.

## Parameters
- `--all` (flag): Also report quartiles, N50, Q20/Q30 and GC. Always used in this module.
- `--tabular` (flag): Tab-separated output. Always used in this module.
- `--threads` (integer, default: task.cpus): Number of threads.
- `ext.args` (string): Extra options, set in nextflow.config or by editing this block's script.
