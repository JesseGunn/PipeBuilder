# UCSC bedGraphToBigWig

Converts a bedGraph (e.g. coverage from bedtools genomecov) to a compressed, indexed bigWig track for genome browsers (IGV, UCSC) and deepTools.
The module sorts the bedGraph first. For chromosome sizes, connect the FASTA's `.fai` from SAMtools Faidx (or any name-length table); it should be a value channel (e.g. through .collect) so every sample uses it.
Homepage: https://genome.ucsc.edu/goldenPath/help/bigWig.html

## Input
- `bedgraph` (bedgraph): tuple(id, bedGraph).
- `sizes` (fai | chrom_sizes): tuple(id, chromosome sizes or `.fai`).

## Output
- `bigwig` (bigwig): tuple(id, `<id>.bw`).

## Parameters
- `-blockSize` (integer, default: 256): Items per index block.
- `-unc` (flag): Don't compress the data.
- `ext.args` (string): Extra options, set in nextflow.config or by editing this block's script.
