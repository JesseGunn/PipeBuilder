# Filtlong

Filters long reads (Oxford Nanopore or PacBio) by length and quality, keeping the best reads for assembly.
Filtlong writes to stdout, so the module compresses its output with gzip.
Homepage: https://github.com/rrwick/Filtlong

## Input
- `long_reads` (fastq_long): tuple(sample, long-read FASTQ).

## Output
- `reads` (fastq_long): tuple(sample, `<sample>.filtered.fastq.gz`).

## Parameters
- `--min_length` (integer, default: 1000 in this module, as in the Filtlong README): Discard reads shorter than this many bases. Filtlong itself has no default.
- `--keep_percent` (number, default: 90 in this module, as in the Filtlong README): Keep only this percentage of the best bases, dropping the worst reads.
- `--target_bases` (integer): Keep only the best reads up to this many total bases (the README example uses 500000000; it depends on genome size).
- `--min_mean_q` (number): Discard reads whose mean quality score (0–100 scale, not Phred) is below this.
- `ext.args` (string, default: --min_length 1000 --keep_percent 90): Set in nextflow.config to replace the options above.
