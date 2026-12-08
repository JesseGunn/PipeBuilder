# bcftools index

Indexes a sorted, bgzipped VCF (`.vcf.gz` -> `.vcf.gz.tbi`) so tools can read just one region, and keeps the VCF and index together. Needed for bcftools merge/isec/region queries, GATK and genome browsers.
Homepage: https://samtools.github.io/bcftools/bcftools.html#index

## Input
- `vcf` (vcf): tuple(id, sorted `.vcf.gz`).

## Output
- `vcf` (vcf_indexed): tuple(id, VCF, `<vcf>.tbi`).

## Parameters
- `--tbi` (flag): Write a tabix (.tbi) index. Always used in this module (the output expects .tbi).
- `ext.args` (string): Extra options, set in nextflow.config or by editing this block's script.
