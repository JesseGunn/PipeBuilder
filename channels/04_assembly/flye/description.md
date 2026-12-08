# Flye

De novo assembler for long reads (Oxford Nanopore or PacBio). Produces contigs plus the assembly graph.
Homepage: https://github.com/mikolmogorov/Flye

## Input
- `reads` (fastq_long): tuple(sample, long-read FASTQ), ideally filtered first.

## Output
- `assembly` (fasta): tuple(sample, `<sample>.assembly.fasta`), the assembled contigs.
- `graph` (gfa): tuple(sample, `<sample>.assembly_graph.gfa`), the repeat/assembly graph.
- `info` (txt): tuple(sample, `<sample>.assembly_info.txt`) with per-contig length, coverage and circularity.

## Parameters
- `read type` (flag, default: --nano-hq): Exactly one of --pacbio-raw, --pacbio-corr, --pacbio-hifi, --nano-raw, --nano-corr, --nano-hq. Set with `ext.read_type`.
- `--threads` (integer, default: task.cpus): Number of threads.
- `--iterations` (integer, default: 1): Polishing rounds after assembly; 0 skips polishing.
- `--meta` (flag): Metagenome / uneven coverage mode.
- `--genome-size` (string): Estimated genome size, e.g. 5m. Only needed with --asm-coverage.
- `ext.args` (string): Extra options, set in nextflow.config.
