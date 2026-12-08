# bedtools intersect

Finds where the regions in two BED files overlap, e.g. peaks found in both replicates.
By default bedtools reports just the overlapping part of each overlap. Add -wa (whole A region) or -u (each A region once) to keep whole regions, and -f/-r to require a minimum overlap.
Homepage: https://bedtools.readthedocs.io/en/latest/content/tools/intersect.html

## Input
- `a` (bed): tuple(id, BED file A).
- `b` (bed): tuple(id, BED file B).

## Output
- `bed` (bed): tuple(id of A, `<id>_intersect.bed`).

## Parameters
- `-wa` (flag): Report the original A region for each overlap.
- `-u` (flag): Report each A region once if it overlaps B at all.
- `-v` (flag): Report A regions with no overlap in B.
- `-f` (number, default: 1E-9, i.e. 1 bp): Minimum overlap as a fraction of A.
- `-r` (flag): Make -f reciprocal (the fraction must hold for B too).
- `ext.args` (string): Extra options, set in nextflow.config or by editing this block's script.
