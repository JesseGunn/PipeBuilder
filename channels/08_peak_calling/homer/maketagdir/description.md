# HOMER makeTagDirectory

Converts aligned reads into a HOMER tag directory, the format HOMER's peak calling and analysis tools read. Make one per sample (IP and input/control).
Homepage: http://homer.ucsd.edu/homer/ngs/tagDir.html

## Input
- `bam` (bam): tuple(sample, BAM). HOMER reads BAM through samtools, which this module includes.

## Output
- `tagdir` (tag_dir): tuple(sample, `<sample>_tags/` tag directory).

## Parameters
- `-unique` (flag, default: on): Keep only uniquely aligned reads (MAPQ > 10, not secondary).
- `-tbp` (integer, default: no limit): Maximum tags per base pair (e.g. 1 to remove PCR duplicates).
- `-fragLength` (integer, default: estimated): Fragment length.
- `-format` (string, default: auto-detected): Force the input format, e.g. sam or bed.
- `ext.args` (string): Extra options, set in nextflow.config or by editing this block's script.
