# GATK CreateSequenceDictionary

Writes the sequence dictionary (`genome.fa` -> `genome.dict`) that GATK and Picard tools need next to the reference FASTA, listing each chromosome's name and length.
The FASTA must be uncompressed (use gunzip first).
Homepage: https://gatk.broadinstitute.org/hc/en-us/articles/360036712531-CreateSequenceDictionary-Picard

## Input
- `fasta` (fasta): tuple(id, reference FASTA).

## Output
- `dict` (dict): tuple(id, `<fasta name without extension>.dict`).

## Parameters
- `--GENOME_ASSEMBLY` / `--SPECIES` (string): Recorded in the dictionary header.
- Java memory (default: 85% of task.memory when set): Passed as -Xmx.
- `ext.args` (string): Extra options, set in nextflow.config or by editing this block's script.
