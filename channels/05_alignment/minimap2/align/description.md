# minimap2 Align

Aligns long reads (Nanopore, PacBio), RNA reads or whole assemblies to a reference and writes an unsorted BAM. The module uses the Nanopore preset (`-x map-ont`): change it for other data.
The reference can be a FASTA or a `.mmi` index from minimap2 Index; it should be a value channel (e.g. through .collect) so every sample uses it.
Homepage: https://github.com/lh3/minimap2

## Input
- `reads` (fastq_long | fastq | fasta): tuple(sample, reads or contigs).
- `reference` (fasta | minimap2_index): tuple(id, FASTA or `.mmi` index).

## Output
- `bam` (bam): tuple(sample, `<sample>.bam`), unsorted alignments.

## Parameters
- `-x` (string, default in this module: map-ont): map-ont, map-pb, map-hifi, lr:hq, sr (short reads), splice (RNA), asm5/asm20 (assemblies). Setting ext.args replaces it.
- `-t` (integer, default: task.cpus): Number of threads.
- `--secondary` (string, default: yes): no leaves out secondary alignments.
- `ext.args` (string): Extra options, set in nextflow.config or by editing this block's script.
