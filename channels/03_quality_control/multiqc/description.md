# MultiQC

Combines QC results from many tools and samples (FastQC zips, Trimmomatic logs, STAR Log.final.out, samtools flagstat, and more) into one HTML report.
Give it every report file at once: gather them with .collect, using .mix first to combine several tools.
Homepage: https://docs.seqera.io/multiqc

## Input
- `reports` (any): A list of QC files (FastQC zips, Trimmomatic logs, STAR logs, flagstat files, ...), gathered with .collect.

## Output
- `report` (html): `multiqc_report.html`.
- `data` (multiqc_data): `multiqc_data/` folder with the parsed statistics.

## Parameters
- `-f` (flag): Overwrite existing reports. Used in this module.
- `-n` (string, default: multiqc_report.html): Report file name.
- `-m` (string): Only use these modules, e.g. -m fastqc -m star.
- `-dd` (integer): Prefix sample names with that many directory levels.
- `-z` (flag): Zip the data folder.
- `ext.args` (string): Extra options, set in nextflow.config or by editing this block's script.
