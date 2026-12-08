# seqtk sample

Randomly keeps a fixed number (or fraction) of reads, e.g. to test a pipeline quickly or to even out sequencing depth between samples. Both files of a pair use the same seed, so pairs stay together.
Homepage: https://github.com/lh3/seqtk

## Input
- `reads` (fastq | fastq_long): tuple(sample, [R1] or [R1, R2]).

## Output
- `reads` (fastq | fastq_long): tuple(sample, `<sample>.sub.fastq.gz`, or `_R1` + `_R2` versions for paired-end).

## Parameters
- `ext.size` (number, default: 1000000): Reads to keep; a value below 1 is a fraction (0.1 keeps 10%).
- `-s` (integer, default in this module: 100): Random seed. Use the same seed to get the same reads again.
- `-2` (flag): Two-pass mode, using less memory for large read counts.
- `ext.args` (string): Extra options, set in nextflow.config or by editing this block's script.
