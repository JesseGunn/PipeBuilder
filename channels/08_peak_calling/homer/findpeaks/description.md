# HOMER findPeaks

Calls peaks (enriched regions) from an IP tag directory against an input/control tag directory, using HOMER's transcription-factor style by default.
The two inputs are paired in the order they arrive. With several replicates, line up each IP with its own control (e.g. .join them by replicate first).
Homepage: http://homer.ucsd.edu/homer/ngs/peaks.html

## Input
- `ip` (tag_dir): tuple(sample, IP/ChIP tag directory).
- `control` (tag_dir): tuple(sample, input/control tag directory).

## Output
- `peaks` (homer_peaks): tuple(sample, `<sample>_peaks.txt`), HOMER's peak table. Convert it with HOMER pos2bed for BED-based tools.

## Parameters
- `-style` (string, default: factor): factor for transcription factors (narrow peaks), histone for broad marks.
- `-fdr` (number, default: 0.001): False discovery rate cutoff.
- `-F` (number, default: 4): Minimum fold enrichment over the control.
- `-L` (number, default: 4): Minimum fold enrichment over the local background.
- `-size` (integer, default: estimated): Peak size.
- `-gsize` (number, default: 2e9): Effective genome size.
- `ext.args` (string): Extra options, set in nextflow.config or by editing this block's script.
