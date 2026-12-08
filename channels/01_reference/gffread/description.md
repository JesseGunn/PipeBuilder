# gffread

Converts a GFF3 annotation (as many genome downloads provide, e.g. NCBI's `genomic.gff`) to GTF, which STAR, featureCounts and VERSE expect. It can also clean up or filter a GTF.
Homepage: https://github.com/gpertea/gffread

## Input
- `annotation` (gff | gtf): tuple(id, GFF3 or GTF file).

## Output
- `gtf` (gtf): tuple(id, `<id>.gtf`).

## Parameters
- `-T` (flag): Write GTF instead of GFF3. Always used in this module.
- `--keep-genes` (flag): Keep gene lines in the output.
- `-F` (flag): Keep all GFF attributes.
- `-g` (path): Genome FASTA, needed by options that read sequence (e.g. -w to write transcript sequences).
- `ext.args` (string): Extra options, set in nextflow.config or by editing this block's script.
