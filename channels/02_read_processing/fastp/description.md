# fastp

Trims adapters and low-quality bases from Illumina reads and writes a QC report in the same pass. Adapters are detected automatically (for paired-end reads, from the overlap of R1 and R2).
Uses single-end mode for one FASTQ per sample and paired-end mode for two. MultiQC reads the JSON report.
Homepage: https://github.com/OpenGene/fastp

## Input
- `reads` (fastq): tuple(sample, [R1] or [R1, R2]).

## Output
- `reads` (fastq): tuple(sample, `<sample>.fastp.fastq.gz`, or `<sample>_R1.fastp.fastq.gz` + `<sample>_R2.fastp.fastq.gz` for paired-end).
- `json` (json): tuple(sample, `<sample>.fastp.json`), the report MultiQC reads.
- `html` (html): tuple(sample, `<sample>.fastp.html`), the report to open in a browser.
- `log` (txt): tuple(sample, `<sample>.fastp.log`), fastp's summary.

## Parameters
- `--thread` (integer, default: task.cpus): Worker threads (fastp uses at most 16).
- `--detect_adapter_for_pe` (flag): Also look for adapter sequences in paired-end reads. Always used in this module for paired-end.
- `--adapter_sequence` (string): Adapter for read 1, if you know it.
- `--qualified_quality_phred` (integer, default: 15): A base below this quality is unqualified.
- `--length_required` (integer, default: 15): Drop reads shorter than this.
- `--trim_poly_g` (flag, default: on for NovaSeq/NextSeq data): Trim poly-G tails.
- `ext.args` (string): Extra options, set in nextflow.config or by editing this block's script.
