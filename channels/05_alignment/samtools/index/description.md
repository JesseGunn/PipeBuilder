# SAMtools Index

Indexes a coordinate-sorted BAM, producing the .bai file that tools such as Pilon, deepTools and genome browsers need to jump to a region.
The output keeps the BAM and its index together.
Homepage: https://www.htslib.org/doc/samtools-index.html

## Input
- `bam` (bam): tuple(sample, coordinate-sorted BAM), e.g. from SAMtools Sort.

## Output
- `bam` (bam_indexed): tuple(sample, BAM, `<bam>.bai`).

## Parameters
- `-@` (integer, default: task.cpus): Extra threads.
- `-c` (flag): Make a CSI index instead of BAI (for very long chromosomes).
- `ext.args` (string): Extra options, set in nextflow.config or by editing this block's script.
