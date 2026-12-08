# gunzip

Decompresses a gzipped file, e.g. a reference genome (`genome.fa.gz`) or annotation (`genes.gtf.gz`) downloaded from Ensembl or UCSC. Many indexers (STAR, BWA, GATK) need the plain file.
The output keeps the file name without `.gz`. Its type is `any`, so it connects to any input: check that the file really is what the next block expects.
Homepage: https://www.gnu.org/software/gzip/

## Input
- `archive` (any): tuple(id, gzipped file).

## Output
- `file` (any): tuple(id, the decompressed file, named without `.gz`).

## Parameters
- `-c` (flag): Write to stdout. Always used in this module, so the original file is kept.
- `ext.args` (string): Extra options, set in nextflow.config or by editing this block's script.
