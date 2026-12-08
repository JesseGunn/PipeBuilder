# bedtools genomecov

Computes read coverage along the genome from a sorted BAM and writes it as a bedGraph (regions with the same depth merged into one line). Convert it to a bigWig with UCSC bedGraphToBigWig for genome browsers.
Homepage: https://bedtools.readthedocs.io/en/latest/content/tools/genomecov.html

## Input
- `bam` (bam): tuple(sample, coordinate-sorted BAM).

## Output
- `bedgraph` (bedgraph): tuple(sample, `<sample>.bedGraph`).

## Parameters
- `-bg` (flag): Write bedGraph. Always used in this module.
- `-bga` (flag): Also report regions with zero coverage.
- `-scale` (number, default: 1): Multiply depth by this (e.g. to normalise to reads per million).
- `-split` (flag): Count split (spliced) RNA-seq reads only where they align, not across introns.
- `-strand` (string): + or -, to count one strand only.
- `ext.args` (string): Extra options, set in nextflow.config or by editing this block's script.
