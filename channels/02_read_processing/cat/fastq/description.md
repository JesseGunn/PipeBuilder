# cat fastq

Joins a sample's FASTQ files from several lanes or sequencing runs into one file, or one per read for paired-end data. Group the files by sample first (e.g. .groupTuple on the sample name).
Files whose names contain `_R2` or `_2.` are treated as read 2, all others as read 1, and each set is joined in name order so lanes stay matched. Plain FASTQ is gzipped on the way.
Homepage: https://www.gnu.org/software/coreutils/

## Input
- `reads` (fastq): tuple(sample, [all FASTQ files of the sample]).

## Output
- `reads` (fastq): tuple(sample, `<sample>_R1.merged.fastq.gz`, plus `<sample>_R2.merged.fastq.gz` for paired-end).

## Parameters
- None: the module has no options. Rename files to follow the `_R1` / `_R2` pattern if read 2 isn't recognised.
