# STAR Index

Builds a STAR genome index from a genome FASTA and a GTF annotation (STAR --runMode genomeGenerate). The GTF adds known splice junctions, which improves spliced RNA-seq alignment.
Homepage: https://github.com/alexdobin/STAR

## Input
- `genome` (fasta): tuple(id, genome FASTA).
- `annotation` (gtf): tuple(id, GTF annotation for that genome).

## Output
- `index` (star_index): tuple(id, `star_index/` folder holding the whole index: Genome, SA, SAindex, chrName.txt, sjdbList.out.tab, ...).

## Parameters
- `--runThreadN` (integer, default: task.cpus): Number of threads.
- `--sjdbOverhang` (integer, default: 100): Ideally read length minus 1 (e.g. 99 for 2×100 bp reads). STAR's manual says 100 works about as well in most cases.
- `--genomeSAindexNbases` (integer, default: 14): Lower it for small genomes: min(14, log2(GenomeLength)/2 - 1).
- `ext.args` (string): Extra options, set in nextflow.config or by editing this block's script.
