# VERSE

Counts reads per gene from aligned RNA-seq reads and a GTF annotation (VERSE, a featureCounts-based counter with HTSeq-style modes).
VERSE assumes paired-end reads. -S tells it the BAM is sorted by coordinate (as STAR writes it) rather than by read name.
Homepage: https://github.com/qinzhu/VERSE

## Input
- `bam` (bam): tuple(sample, aligned BAM).
- `annotation` (gtf): tuple(id, GTF annotation). Should be a value channel (e.g. through .collect) so every sample uses it.

## Output
- `counts` (counts): tuple(sample, `<sample>.exon.txt`), read counts per gene.
- `summary` (txt): tuple(sample, `<sample>.exon.summary.txt`), assigned/unassigned read totals.

## Parameters
- `-z` (integer, default: 0): Counting mode. 0 = featureCounts; 1 = HTSeq union; 2 = intersection-strict; 3 = intersection-nonempty.
- `-s` (integer, default: 0): Strandedness. 0 = unstranded, 1 = stranded, 2 = reverse.
- `-t` (string, default: exon): Feature type to count.
- `-g` (string, default: gene_id): GTF attribute that groups features into genes.
- `-S` (flag): Input is coordinate-sorted. Always used in this module.
- `--singleEnd` (flag): Reads are single-end (VERSE assumes paired-end).
- `ext.args` (string): Extra options, set in nextflow.config or by editing this block's script.
