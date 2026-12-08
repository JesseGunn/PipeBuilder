# BWA-MEM2 Index

Builds a BWA-MEM2 index from a FASTA so short reads can be aligned with BWA-MEM2. Needs much more memory than BWA (about 64 GB for a human genome), but alignment is then 2-3 times faster.
The index files (`index.0123`, `index.bwt.2bit.64`, ...) are kept together in one folder.
Homepage: https://github.com/bwa-mem2/bwa-mem2

## Input
- `reference` (fasta): tuple(id, FASTA) to index.

## Output
- `index` (bwamem2_index): tuple(id, `bwamem2_index/` folder with prefix `index`).

## Parameters
- None that change the index.
- `ext.args` (string): Extra options, set in nextflow.config or by editing this block's script.
