# bcftools stats

Summarises a VCF: number of SNPs and indels, transition/transversion ratio, and quality, depth and indel-length distributions. A quick sanity check on a call set; MultiQC reads it.
Homepage: https://samtools.github.io/bcftools/bcftools.html#stats

## Input
- `vcf` (vcf): tuple(id, VCF or BCF).

## Output
- `stats` (bcftools_stats): tuple(id, `<id>.bcftools_stats.txt`).

## Parameters
- `-F` (path): Reference FASTA, to check indel context.
- `-s` (string): Per-sample stats for these samples (- for all).
- `ext.args` (string): Extra options, set in nextflow.config or by editing this block's script.
