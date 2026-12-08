# featureCounts

Counts how many reads fall on each gene, from aligned RNA-seq reads and a GTF annotation. The counts table is the input for differential expression (DESeq2, edgeR); MultiQC reads the summary.
By default reads are counted as single-end and unstranded: add `-p --countReadPairs` for paired-end data and `-s 1`/`-s 2` for stranded libraries.
Homepage: https://subread.sourceforge.net/featureCounts.html

## Input
- `bam` (bam): tuple(sample, aligned BAM).
- `annotation` (gtf): tuple(id, GTF annotation). Should be a value channel (e.g. through .collect) so every sample uses it.

## Output
- `counts` (counts): tuple(sample, `<sample>.featureCounts.txt`), read counts per gene.
- `summary` (txt): tuple(sample, `<sample>.featureCounts.txt.summary`), assigned/unassigned read totals.

## Parameters
- `-T` (integer, default: task.cpus): Number of threads.
- `-p --countReadPairs` (flag): Count fragments (pairs) instead of reads, for paired-end data.
- `-s` (integer, default: 0): Strandedness. 0 = unstranded, 1 = stranded, 2 = reverse.
- `-t` (string, default: exon): Feature type to count.
- `-g` (string, default: gene_id): GTF attribute that groups features into genes.
- `-M` / `-O` (flag): Also count multi-mapping reads / reads overlapping several genes.
- `ext.args` (string): Extra options, set in nextflow.config or by editing this block's script.
