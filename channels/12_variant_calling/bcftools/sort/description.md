# bcftools sort

Sorts a VCF by chromosome and position, e.g. after joining or converting files. Indexing (tabix, bcftools index) needs a sorted, bgzipped VCF.
Homepage: https://samtools.github.io/bcftools/bcftools.html#sort

## Input
- `vcf` (vcf): tuple(id, VCF or BCF).

## Output
- `vcf` (vcf): tuple(id, `<id>.sorted.vcf.gz`).

## Parameters
- `-m` (string, default: 768M): Memory to use before writing temporary files.
- `ext.args` (string): Extra options, set in nextflow.config or by editing this block's script.
