# Prokka

Annotates a prokaryotic genome: finds genes, rRNAs and tRNAs and predicts their functions.
Writes a full set of annotation files. This block exposes the three most used.
Homepage: https://github.com/tseemann/prokka

## Input
- `assembly` (fasta): tuple(sample, genome FASTA).

## Output
- `gff` (gff): tuple(sample, `<sample>.gff`), annotation plus sequence (GFF3).
- `gbk` (gbk): tuple(sample, `<sample>.gbk`), GenBank format.
- `faa` (faa): tuple(sample, `<sample>.faa`), translated protein sequences.

## Parameters
- `--cpus` (integer, default: task.cpus): Number of CPUs (Prokka's own default is 8; 0 means all).
- `--kingdom` (string, default: Bacteria): Archaea, Bacteria, Mitochondria or Viruses.
- `--genus` (string, default: Genus): Genus name, used with --usegenus.
- `--locustag` (string, default: PROKKA): Prefix for locus tags.
- `--compliant` (flag): Make the output follow GenBank/ENA/DDBJ rules.
- `ext.args` (string): Extra options, set in nextflow.config.
