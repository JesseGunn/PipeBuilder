# SAMtools Faidx

Indexes a FASTA file (`genome.fa` -> `genome.fa.fai`) so tools can jump to any region. GATK, bcftools mpileup/norm and genome browsers need it. The first two columns (name and length) also work as a chromosome sizes file.
The FASTA must be plain or bgzip-compressed, not ordinary gzip: use gunzip first.
Homepage: https://www.htslib.org/doc/samtools-faidx.html

## Input
- `fasta` (fasta): tuple(id, FASTA).

## Output
- `fai` (fai): tuple(id, `<fasta>.fai`).

## Parameters
- None that change the index.
- `ext.args` (string): Extra options, set in nextflow.config or by editing this block's script.
