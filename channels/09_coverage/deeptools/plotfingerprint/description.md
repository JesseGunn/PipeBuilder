# deepTools plotFingerprint

Plots a ChIP-seq "fingerprint": the cumulative read coverage across the genome. A good IP sample bends sharply (reads pile up in a few places); input/background stays close to the diagonal.
Homepage: https://deeptools.readthedocs.io/en/latest/content/tools/plotFingerprint.html

## Input
- `bam` (bam_indexed): tuple(sample, sorted BAM, BAI), e.g. from SAMtools Index.

## Output
- `plot` (png): tuple(sample, `<sample>_fingerprint.png`).

## Parameters
- `-p` (integer, default: task.cpus): Number of processors (deepTools' own default is 1).
- `--binSize` (integer, default: 500): Size of the bins reads are counted in.
- `--numberOfSamples` (integer, default: 500000): Number of bins sampled.
- `--outQualityMetrics` (path): Also write quality metrics (e.g. JS distance).
- `--samFlagExclude` (integer): Skip reads with these flags, e.g. 1024 for duplicates (replaces --ignoreDuplicates, removed in deepTools 4).
- `ext.args` (string): Extra options, set in nextflow.config or by editing this block's script.
