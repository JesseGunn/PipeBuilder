# HOMER annotatePeaks

Annotates peaks with their nearest gene and genomic feature (promoter, exon, intron, intergenic, ...), using a genome FASTA and a GTF annotation.
Homepage: http://homer.ucsd.edu/homer/ngs/annotation.html

## Input
- `peaks` (bed): tuple(id, peaks as BED, or a HOMER peak file).
- `genome` (fasta): tuple(id, genome FASTA).
- `annotation` (gtf): tuple(id, GTF annotation for that genome).

## Output
- `annotated` (txt): tuple(id, `<id>_annotated.txt`), a table with one row per peak.

## Parameters
- `-gtf` (path, used here): Gene annotation in GTF format (-gff / -gff3 also work).
- `-size` (integer, default: from the peak file): Region size around each peak.
- `-annStats` (path): Also write annotation statistics.
- `ext.args` (string): Extra options, set in nextflow.config or by editing this block's script.
