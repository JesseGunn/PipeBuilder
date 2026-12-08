# QUAST

Evaluates an assembly against a reference genome, reporting contiguity (N50, number of contigs) and correctness (misassemblies, mismatches).
Can be used more than once, e.g. to compare polished and unpolished assemblies.
Homepage: https://github.com/ablab/quast

## Input
- `assembly` (fasta): tuple(sample, assembly FASTA) to evaluate.
- `reference` (fasta): tuple(id, reference FASTA) to compare against. A value channel, reused for every sample.

## Output
- `report` (quast_dir): tuple(sample, QUAST directory with report.txt, report.tsv, report.html and icarus.html).

## Parameters
- `-t` (integer, default: task.cpus): Number of threads. QUAST's own default is 25% of CPUs.
- `-m` (integer, default: 500): Ignore contigs shorter than this (--min-contig).
- `-g` (path): Gene/feature annotation of the reference, e.g. a GFF.
- `--large` (flag): Settings for large genomes (over 100 Mbp).
- `ext.args` (string): Extra options, set in nextflow.config.
