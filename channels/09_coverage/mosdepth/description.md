# mosdepth

Measures sequencing depth from an indexed BAM: mean coverage per chromosome, the share of the genome covered at 1x, 10x, 30x..., and per-base depth. Much faster than other coverage tools; MultiQC reads the summary and distribution.
Homepage: https://github.com/brentp/mosdepth

## Input
- `bam` (bam_indexed): tuple(sample, sorted BAM, BAI), e.g. from SAMtools Index.

## Output
- `summary` (mosdepth_summary): tuple(sample, `<sample>.mosdepth.summary.txt`), mean depth per chromosome.
- `dist` (mosdepth_dist): tuple(sample, `<sample>.mosdepth.global.dist.txt`), share of bases at each depth.
- `per_base` (bed): tuple(sample, `<sample>.per-base.bed.gz`), depth along the genome.

## Parameters
- `--threads` (integer, default: task.cpus): Extra threads for decompressing the BAM.
- `--by` (string): A BED file of regions (e.g. exome targets) or a window size such as 500.
- `--fast-mode` (flag): Skip per-base mate overlap and CIGAR checks; much faster, nearly the same numbers.
- `--mapq` (integer, default: 0): Ignore reads with mapping quality below this.
- `--no-per-base` (flag): Don't write per-base depth. Leave it out: this module expects the file.
- `ext.args` (string): Extra options, set in nextflow.config or by editing this block's script.
