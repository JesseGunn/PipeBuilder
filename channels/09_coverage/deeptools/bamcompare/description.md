# deepTools bamCompare
Compares a ChIP BAM with its input/control BAM bin by bin and writes the result as a bigWig (log2 ratio by default), so background is removed before plotting.
The two inputs are paired in the order they arrive: join IP and control by replicate first, then split them with map, as for HOMER findPeaks.
Homepage: https://deeptools.readthedocs.io/en/latest/content/tools/bamCompare.html

## Input
- `ip` (bam_indexed): tuple(sample, sorted BAM, BAI) of the ChIP sample.
- `control` (bam_indexed): tuple(id, sorted BAM, BAI) of the matching input/control.

## Output
- `bigwig` (bigwig): tuple(sample, `<sample>_vs_control.bw`).

## Parameters
- `--operation` (string, default: log2): log2, ratio, subtract, add, mean, reciprocal_ratio, first or second.
- `--scaleFactorsMethod` (string, default: readCount): readCount, SES or None (None lets --normalizeUsing apply).
- `--binSize` (integer, default: 50): Bin size in bases.
- `--smoothLength` (integer): Average over this many bases for a smoother track (larger than --binSize).
- `--extendReads` (integer): Extend reads to this fragment length.
- `--centerReads` (flag): Centre reads on the fragment, for a sharper signal (use with --extendReads).
- `-p` (integer, default: task.cpus): Number of processors.
- `ext.args` (string): Extra options, set in nextflow.config or by editing this block's script.
