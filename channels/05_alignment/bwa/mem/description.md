# BWA-MEM

Aligns short reads (70 bp to 1 Mbp) to a BWA index and writes an unsorted BAM. Uses paired-end mode when a sample has two FASTQ files. BWA-MEM is the standard aligner for DNA re-sequencing (variant calling).
Each read gets a read group with the sample name (`@RG ID:<sample> SM:<sample>`), which GATK and most variant callers need.
The index should be a value channel (e.g. pass it through .collect) so every sample can use it.
Homepage: https://github.com/lh3/bwa

## Input
- `reads` (fastq): tuple(sample, [R1] or [R1, R2]).
- `index` (bwa_index): tuple(id, index folder) from BWA Index.

## Output
- `bam` (bam): tuple(sample, `<sample>.bam`), unsorted alignments. Sort it before marking duplicates or variant calling.

## Parameters
- `-t` (integer, default: task.cpus): Number of threads.
- `-R` (string, default in this module: @RG\tID:<sample>\tSM:<sample>): Read group line.
- `-M` (flag): Mark shorter split hits as secondary (needed by older Picard versions).
- `-k` (integer, default: 19): Minimum seed length.
- `ext.args` (string): Extra options, set in nextflow.config or by editing this block's script.
