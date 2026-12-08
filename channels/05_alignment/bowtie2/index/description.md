# Bowtie2 Index

Builds a Bowtie2 index from a FASTA (an assembly or a reference genome) so short reads can be aligned to it.
The index files (`index.1.bt2` ... `index.rev.2.bt2`) are kept together in one folder.
Homepage: https://bowtie-bio.sourceforge.net/bowtie2/manual.shtml

## Input
- `reference` (fasta): tuple(id, FASTA) to index.

## Output
- `index` (bowtie2_index): tuple(id, `bowtie2_index/` folder with prefix `index`).

## Parameters
- `--threads` (integer, default: task.cpus): Number of threads (Bowtie2's own default is 1).
- `--large-index` (flag): Force a large (.bt2l) index, for genomes over about 4 billion bases.
- `ext.args` (string): Extra options, set in nextflow.config.
