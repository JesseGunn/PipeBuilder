# Pilon

Polishes an assembly using short-read alignments, fixing SNPs, small indels, gaps and local misassemblies left by long-read assembly.
Needs the reads aligned to this same assembly, sorted and indexed.
Homepage: https://github.com/broadinstitute/pilon/wiki

## Input
- `assembly` (fasta): tuple(sample, assembly FASTA) to polish.
- `bam` (bam_indexed): tuple(sample, sorted BAM, BAI) of short reads aligned to that assembly.

## Output
- `assembly` (fasta): tuple(sample, `<sample>.pilon.fasta`), the polished assembly.
- `changes` (txt): tuple(sample, `<sample>.pilon.changes`) listing every change made.

## Parameters
- `--fix` (string, default: all): What to fix: all (snps, indels, gaps, local), bases, none, or a comma-separated list.
- `--frags` (path): Paired-end BAM. Can be repeated.
- `--output` (string, default: pilon): Output prefix. This module uses `<sample>.pilon`.
- `--changes` (flag): Write a file listing the changes. On in this module.
- `--vcf` (flag): Also write a VCF of every base.
- `memory` (string, default: task.memory): Passed to Java as -Xmx. Pilon is memory-hungry.
- `ext.args` (string): Extra options, set in nextflow.config.
