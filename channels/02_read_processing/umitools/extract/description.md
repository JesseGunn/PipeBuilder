# UMI-tools extract

Cuts the unique molecular identifier (UMI) from the start of each read and adds it to the read name, so UMI-tools dedup can later tell PCR duplicates from real duplicates.
The UMI pattern depends on your library kit. The module uses 8 bases at the start of read 1 (`--bc-pattern=NNNNNNNN`): set ext.args to match yours.
Homepage: https://umi-tools.readthedocs.io/en/latest/reference/extract.html

## Input
- `reads` (fastq): tuple(sample, [R1] or [R1, R2]).

## Output
- `reads` (fastq): tuple(sample, `<sample>.umi_extract.fastq.gz`, or `_R1` + `_R2` versions for paired-end).
- `log` (txt): tuple(sample, `<sample>.umi_extract.log`).

## Parameters
- `--bc-pattern` (string, required, used here: NNNNNNNN): UMI pattern on read 1 (N = UMI base, C = cell barcode, X = kept base).
- `--bc-pattern2` (string): UMI pattern on read 2.
- `--extract-method` (string, default: string): string or regex.
- `ext.args` (string): Extra options, set in nextflow.config or by editing this block's script.
