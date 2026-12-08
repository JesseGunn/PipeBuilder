# tabix

Indexes a sorted, bgzip-compressed VCF (`.vcf.gz` -> `.vcf.gz.tbi`) and keeps the two together, for tools that read regions (GATK, bcftools, IGV). Same result as bcftools index --tbi.
For other tab-separated files (BED, GFF) set ext.args to `-p bed` or `-p gff`; the output type stays `vcf_indexed`.
Homepage: https://www.htslib.org/doc/tabix.html

## Input
- `vcf` (vcf): tuple(id, sorted `.vcf.gz`).

## Output
- `vcf` (vcf_indexed): tuple(id, VCF, `<vcf>.tbi`).

## Parameters
- `-p` (string, default in this module: vcf): File format: gff, bed, sam, vcf. Setting ext.args replaces it.
- `-C` (flag): Write a CSI index instead (for chromosomes over 512 Mbp). The output expects .tbi, so change it too.
- `ext.args` (string): Extra options, set in nextflow.config or by editing this block's script.
