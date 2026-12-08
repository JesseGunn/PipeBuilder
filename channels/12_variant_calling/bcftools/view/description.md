# bcftools view

Selects variants from a VCF: by filter status (`-f PASS`), type (`-v snps`), quality (`-i 'QUAL>30'`), samples (`-s`) or regions. With no options it converts the input to a bgzipped VCF.
Homepage: https://samtools.github.io/bcftools/bcftools.html#view

## Input
- `vcf` (vcf): tuple(id, VCF or BCF).

## Output
- `vcf` (vcf): tuple(id, `<id>.filtered.vcf.gz`).

## Parameters
- `-f` (string): Keep sites whose FILTER is one of these, e.g. PASS.
- `-v` (string): Variant types to keep: snps, indels, mnps, other.
- `-i` / `-e` (string): Include / exclude sites matching an expression, e.g. 'QUAL>30 && INFO/DP>10'.
- `-s` (string): Samples to keep (comma-separated).
- `ext.args` (string): Extra options, set in nextflow.config or by editing this block's script.
