# BBDuk

Trims adapters and filters out contaminant reads by k-mer matching (BBTools). The module trims the adapters in BBDuk's built-in list, using the settings from the BBDuk guide.
Change `ref=` to a FASTA of your own sequences (e.g. PhiX or rRNA) to filter those instead. MultiQC reads the log.
Homepage: https://jgi.doe.gov/data-and-tools/software-tools/bbtools/bb-tools-user-guide/bbduk-guide/

## Input
- `reads` (fastq): tuple(sample, [R1] or [R1, R2]).

## Output
- `reads` (fastq): tuple(sample, `<sample>.bbduk.fastq.gz`, or `_R1` + `_R2` versions for paired-end).
- `log` (txt): tuple(sample, `<sample>.bbduk.log`), BBDuk's summary.

## Parameters
- `ref` (string, default in this module: adapters): Sequences to match; `adapters`, `phix` and `artifacts` are built in.
- `ktrim` (string, default in this module: r): r trims to the right of a match (adapters); leave it out to drop matching reads instead.
- `k` / `mink` / `hdist` (integer, default in this module: 23 / 11 / 1): K-mer length, shortest k-mer at read ends, mismatches allowed.
- `qtrim` / `trimq` (string / integer): Quality-trim ends (e.g. qtrim=rl trimq=10).
- `minlen` (integer, default: 10): Drop reads shorter than this.
- `ext.args` (string): Extra options, set in nextflow.config or by editing this block's script.
