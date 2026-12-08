# bcftools norm

Writes variants in one standard form so they can be compared and annotated: indels are left-aligned against the reference and multiallelic sites are split into one line per allele. Do this before comparing VCFs or annotating with VEP/snpEff.
Homepage: https://samtools.github.io/bcftools/bcftools.html#norm

## Input
- `vcf` (vcf): tuple(id, VCF or BCF).
- `fasta` (fasta): tuple(id, reference FASTA). Should be a value channel (e.g. through .collect).

## Output
- `vcf` (vcf): tuple(id, `<id>.norm.vcf.gz`).

## Parameters
- `-m` (string, default in this module: -any): Split (-) or join (+) multiallelic sites: snps, indels, both or any. Setting ext.args replaces it.
- `-d` (string): Remove duplicate records: snps, indels, both, all or exact.
- `-c` (string, default: e): What to do when REF doesn't match the reference: e (error), w (warn), x (exclude), s (set).
- `ext.args` (string): Extra options, set in nextflow.config or by editing this block's script.
