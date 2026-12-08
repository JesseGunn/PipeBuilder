# SAMtools Idxstats

Counts mapped and unmapped reads per chromosome or contig, read straight from the BAM index, so it's very fast. Handy for checking sex chromosomes or contamination; MultiQC reads it.
Homepage: https://www.htslib.org/doc/samtools-idxstats.html

## Input
- `bam` (bam_indexed): tuple(sample, sorted BAM, BAI), e.g. from SAMtools Index.

## Output
- `idxstats` (idxstats): tuple(sample, `<sample>.idxstats`): name, length, mapped and unmapped reads per sequence.

## Parameters
- None that change the output.
- `ext.args` (string): Extra options, set in nextflow.config or by editing this block's script.
