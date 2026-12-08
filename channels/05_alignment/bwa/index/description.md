# BWA Index

Builds a BWA index from a FASTA (a reference genome or assembly) so short reads can be aligned with BWA-MEM. Takes about an hour and 5 GB of memory for a human genome.
The index files (`index.amb` ... `index.sa`) are kept together in one folder.
Homepage: https://github.com/lh3/bwa

## Input
- `reference` (fasta): tuple(id, FASTA) to index.

## Output
- `index` (bwa_index): tuple(id, `bwa_index/` folder with prefix `index`).

## Parameters
- `-a` (string, default: auto): Algorithm: is (small genomes) or bwtsw (large genomes); chosen automatically.
- `ext.args` (string): Extra options, set in nextflow.config or by editing this block's script.
