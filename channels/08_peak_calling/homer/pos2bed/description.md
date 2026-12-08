# HOMER pos2bed

Converts a HOMER peak file into BED format so it can be used with bedtools, genome browsers and other BED-based tools.
Homepage: http://homer.ucsd.edu/homer/ngs/miscellaneous.html

## Input
- `peaks` (homer_peaks): tuple(sample, HOMER peak file) from HOMER findPeaks.

## Output
- `bed` (bed): tuple(sample, `<sample>_peaks.bed`).

## Parameters
- `ext.args` (string): Extra options for pos2bed.pl, set in nextflow.config or by editing this block's script.
