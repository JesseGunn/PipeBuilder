# NCBI Datasets

Downloads a genome assembly from NCBI with the `datasets` command-line tool and unpacks the genome FASTA.
Homepage: https://www.ncbi.nlm.nih.gov/datasets/docs/v2/reference-docs/command-line/datasets/download/genome/

## Input
- `accession` (accession): NCBI assembly accession (GCA_ or GCF_), e.g. from the Reference Accession block.

## Output
- `genome` (fasta): tuple(accession, `<accession>_<assembly name>_genomic.fna`). A value channel when the accession is one.

## Parameters
- `--include` (string, default: genome): Files to download. Also rna, protein, cds, gff3, gtf, gbff, seq-report, all or none.
- `--assembly-source` (string): RefSeq, GenBank or all.
- `--assembly-version` (string, default: current): Which version of the accession to fetch.
- `--dehydrated` (flag): Download a small package and fetch the data later with `datasets rehydrate`.
- `ext.args` (string): Extra options, set in nextflow.config.
