# GATK HaplotypeCaller

Calls germline SNPs and indels by re-assembling the reads in each active region into haplotypes. The GATK Best Practices caller for diploid DNA; more accurate for indels than bcftools.
Reads need a read group (BWA-MEM, BWA-MEM2 and minimap2 Align add one) and should have duplicates marked. The reference FASTA must be uncompressed, with its `.fai` (SAMtools Faidx) and `.dict` (GATK CreateSequenceDictionary) made from the same file. Make all three value channels (e.g. through .collect) so every sample uses them.
Homepage: https://gatk.broadinstitute.org/hc/en-us/articles/360037225632-HaplotypeCaller

## Input
- `bam` (bam_indexed): tuple(sample, sorted BAM, BAI).
- `fasta` (fasta): tuple(id, reference FASTA).
- `fai` (fai): tuple(id, `<fasta>.fai`).
- `dict` (dict): tuple(id, `<fasta name>.dict`).

## Output
- `vcf` (vcf): tuple(sample, `<sample>.vcf.gz`).
- `tbi` (tbi): tuple(sample, `<sample>.vcf.gz.tbi`).

## Parameters
- `-ERC` (string, default: NONE): GVCF writes a gVCF for joint genotyping of many samples.
- `-L` (path): Only call in these intervals (BED or interval list), e.g. exome targets.
- `--native-pair-hmm-threads` (integer, default: task.cpus): Threads for the PairHMM step.
- `-stand-call-conf` (number, default: 30): Minimum confidence to call a variant.
- Java memory (default: 85% of task.memory when set): Passed as -Xmx.
- `ext.args` (string): Extra options, set in nextflow.config or by editing this block's script.
