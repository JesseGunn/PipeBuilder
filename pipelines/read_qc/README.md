# Read Quality Control

Checks the quality of paired-end Illumina reads with FastQC, trims adapters and low-quality bases with fastp, and gathers every report into one MultiQC page.

## Steps

1. **File** `samplesheet.csv` → **.splitCsv** → **.map** into one item per sample: `(sample, [fastq_1, fastq_2])`.
2. **.flatMap** splits each pair into two items, so **FastQC** runs once per file.
3. **fastp** trims each pair (adapters are detected automatically) and writes a JSON report.
4. The FastQC zips and fastp JSON reports are stripped of their sample names (**.map**), merged (**.mix**) and gathered into one list (**.collect**) for **MultiQC**.
5. **Publish** copies the FastQC pages to `results/fastqc`, the trimmed reads to `results/trimmed` and the MultiQC report to `results/multiqc`.

## Inputs

`samplesheet.csv` in the project, one row per sample:

```
sample,fastq_1,fastq_2
sample1,data/sample1_R1.fastq.gz,data/sample1_R2.fastq.gz
```

Stub runs use an example sample sheet when the file isn't in the project yet.
