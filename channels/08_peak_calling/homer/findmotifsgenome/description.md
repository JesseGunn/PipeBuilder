# HOMER findMotifsGenome

Finds DNA sequence motifs enriched in peaks, both known motifs and new (de novo) ones, compared with matched background sequence from the genome.
Homepage: http://homer.ucsd.edu/homer/ngs/peakMotifs.html

## Input
- `peaks` (bed): tuple(id, peaks as BED, or a HOMER peak file).
- `genome` (fasta): tuple(id, genome FASTA).

## Output
- `motifs` (homer_motifs): tuple(id, `<id>_motifs/` with homerResults.html, knownResults.html, knownResults.txt and the motif files).

## Parameters
- `-size` (integer or "given", default: 200): Size of the region around each peak centre to search; given uses each peak's own size.
- `-len` (list, default: 8,10,12): Motif lengths to look for.
- `-p` (integer, default: task.cpus): Number of threads (HOMER's own default is 1).
- `-preparsedDir` (path, used here: ./preparsed): Where HOMER keeps background sequences it prepares from the genome; must be writable.
- `ext.args` (string): Extra options, set in nextflow.config or by editing this block's script.
