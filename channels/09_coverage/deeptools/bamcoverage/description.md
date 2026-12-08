# deepTools bamCoverage

Turns an indexed BAM into a coverage track (bigWig): read coverage in fixed-size bins along the genome, for genome browsers and for deepTools' summary and profile tools.
Homepage: https://deeptools.readthedocs.io/en/latest/content/tools/bamCoverage.html

## Input
- `bam` (bam_indexed): tuple(sample, sorted BAM, BAI), e.g. from SAMtools Index.

## Output
- `bigwig` (bigwig): tuple(sample, `<sample>.bw`).

## Parameters
- `-p` (integer, default: task.cpus): Number of processors (deepTools' own default is 1).
- `--binSize` (integer, default: 50): Bin size in bases.
- `--normalizeUsing` (string, default: None): RPKM, CPM, BPM or RPGC (RPGC also needs --effectiveGenomeSize).
- `-e` (flag): Extend reads to the fragment length.
- `-of` (string, default: bigwig): Output format: bigwig or bedgraph.
- `ext.args` (string): Extra options, set in nextflow.config or by editing this block's script.
