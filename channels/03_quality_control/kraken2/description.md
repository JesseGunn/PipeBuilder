# Kraken2

Assigns each read to a taxon by matching its k-mers against a database, and writes a report of how many reads came from each species, genus, etc. Useful to spot contamination or to profile a metagenome. MultiQC reads the report.
You need a Kraken2 database folder (`hash.k2d`, `opts.k2d`, `taxo.k2d`): download a prebuilt one from https://benlangmead.github.io/aws-indexes/k2 and connect it with a File block, or unpack the .tar.gz with untar. Databases are large: the standard one needs about 100 GB of memory, the 8 GB/16 GB "capped" ones fit on a laptop.
Homepage: https://github.com/DerrickWood/kraken2

## Input
- `reads` (fastq | fastq_long): tuple(sample, [R1] or [R1, R2]).
- `db` (kraken2_db | any): tuple(id, Kraken2 database folder). Should be a value channel (e.g. through .collect) so every sample uses it.

## Output
- `report` (kraken2_report): tuple(sample, `<sample>.kraken2.report.txt`), reads per taxon.

## Parameters
- `--threads` (integer, default: task.cpus): Number of threads.
- `--confidence` (number, default: 0): Minimum share of a read's k-mers that must support a call (0-1); 0.1 cuts false positives.
- `--memory-mapping` (flag): Read the database from disk instead of loading it into memory (slower, uses little memory).
- `--minimum-hit-groups` (integer, default: 2): Hit groups needed for a call.
- `ext.args` (string): Extra options, set in nextflow.config or by editing this block's script.
