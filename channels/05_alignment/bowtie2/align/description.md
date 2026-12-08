# Bowtie2 Align

Aligns short reads to a Bowtie2 index and writes an unsorted BAM. Uses paired-end mode (-1/-2) when a sample has two FASTQ files, otherwise -U.
Bowtie2 writes SAM to stdout, so the module converts it to BAM with samtools.
With several samples, make sure each reads item is paired with the index built for that sample.
Homepage: https://bowtie-bio.sourceforge.net/bowtie2/manual.shtml

## Input
- `reads` (fastq): tuple(sample, [R1] or [R1, R2]).
- `index` (bowtie2_index): tuple(id, Bowtie2 index folder) from Bowtie2 Index.

## Output
- `bam` (bam): tuple(sample, `<sample>.bam`), unsorted alignments. Sort it before polishing or variant calling.

## Parameters
- `-p` (integer, default: task.cpus): Number of threads (Bowtie2's own default is 1).
- `preset` (flag, default: --sensitive): --very-fast, --fast, --sensitive or --very-sensitive (and the -local versions).
- `-X` (integer, default: 500): Maximum fragment length for valid paired-end alignments (--maxins).
- `-I` (integer, default: 0): Minimum fragment length (--minins).
- `--no-unal` (flag): Leave out reads that didn't align.
- `ext.args` (string): Extra options, set in nextflow.config.
