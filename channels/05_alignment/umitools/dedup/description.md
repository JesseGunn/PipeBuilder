# UMI-tools dedup

Removes PCR duplicates using the UMIs that UMI-tools extract put in the read names: reads at the same position with the same UMI are copies of one molecule. More accurate than MarkDuplicates for UMI libraries.
Needs an indexed, coordinate-sorted BAM (SAMtools Index). The output is sorted but not indexed.
Homepage: https://umi-tools.readthedocs.io/en/latest/reference/dedup.html

## Input
- `bam` (bam_indexed): tuple(sample, sorted BAM, BAI), from reads processed by UMI-tools extract.

## Output
- `bam` (bam): tuple(sample, `<sample>.dedup.bam`).
- `log` (txt): tuple(sample, `<sample>.dedup.log`).

## Parameters
- `--paired` (flag): Reads are paired-end (set this for paired data).
- `--method` (string, default: directional): How similar UMIs are grouped: unique, percentile, cluster, adjacency or directional.
- `--umi-separator` (string, default: _): Character before the UMI in read names.
- `ext.args` (string): Extra options, set in nextflow.config or by editing this block's script.
