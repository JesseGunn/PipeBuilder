# bedtools remove (blacklist filter)

Removes every region that overlaps a set of regions to exclude, typically the ENCODE blacklist of problem regions that attract artefactual signal (bedtools intersect -v).
The blacklist is shared by every input, so pass it as a value channel (e.g. through .collect) if there are several BED files.
Homepage: https://bedtools.readthedocs.io/en/latest/content/tools/intersect.html

## Input
- `regions` (bed): tuple(id, BED of regions to filter), e.g. peaks.
- `exclude` (bed): tuple(id, BED of regions to remove), e.g. the ENCODE blacklist.

## Output
- `bed` (bed): tuple(id, `<id>_filtered.bed`), the regions that don't overlap the excluded set.

## Parameters
- `-v` (flag, always used): Keep only regions with no overlap.
- `-f` (number, default: 1E-9, i.e. 1 bp): Minimum overlap (fraction of each region) that counts as overlapping.
- `ext.args` (string): Extra options, set in nextflow.config or by editing this block's script.
