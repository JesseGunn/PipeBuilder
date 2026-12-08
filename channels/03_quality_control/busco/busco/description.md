# BUSCO

Assesses genome completeness by searching for genes expected to be present in a single copy in a lineage (BUSCO v6).
With no lineage given it uses BUSCO's default automatic lineage selection (searches archaea, bacteria and eukaryota).
Homepage: https://busco.ezlab.org

## Input
- `assembly` (fasta): tuple(sample, genome FASTA).

## Output
- `results` (busco_dir): tuple(sample, `busco_<sample>/` results directory). Connect this to BUSCO Plot.
- `summary` (txt): tuple(sample, `short_summary.*.txt`) with the completeness scores.

## Parameters
- `-l` (string, default: automatic lineage selection): Lineage dataset, e.g. `bacteria_odb12`. Set it by editing this block's script or with `ext.lineage` in nextflow.config.
- `--auto-lineage-prok` (flag): Limit automatic selection to archaea and bacteria (faster for prokaryotes).
- `-m` (string, default: genome): Input mode: genome, proteins or transcriptome.
- `--cpu` (integer, default: task.cpus): Number of threads.
- `--offline` (flag): Don't download datasets; use `--download_path` instead.
- `ext.args` (string): Extra options, set in nextflow.config.
