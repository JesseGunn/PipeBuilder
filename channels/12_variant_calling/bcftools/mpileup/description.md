# bcftools mpileup + call

Calls SNPs and small indels from aligned reads: `mpileup` piles up the bases at each position and `call` decides the genotype. Simple and fast, good for haploid or small genomes (bacteria, viruses) and quick checks; GATK HaplotypeCaller is more accurate for indels in diploid genomes.
The reference FASTA must be the one the reads were aligned to, uncompressed or bgzipped; it should be a value channel (e.g. through .collect) so every sample uses it.
Homepage: https://samtools.github.io/bcftools/howtos/variant-calling.html

## Input
- `bam` (bam_indexed): tuple(sample, sorted BAM, BAI), duplicates marked.
- `fasta` (fasta): tuple(id, reference FASTA).

## Output
- `vcf` (vcf): tuple(sample, `<sample>.vcf.gz`), variant sites, bgzip-compressed.

## Parameters
- `-a` (string, default in this module: AD,DP): Per-sample fields to add (allele depth, depth).
- `-q` / `-Q` (integer, default: 0 / 13): Minimum mapping / base quality (mpileup).
- `ext.args2` (string, default in this module: -mv): Options for bcftools call. -m = multiallelic caller, -v = variant sites only.
- `--ploidy` (string, default: 2): Set in ext.args2, e.g. --ploidy 1 for bacteria.
- `ext.args` (string): Extra options, set in nextflow.config or by editing this block's script.
