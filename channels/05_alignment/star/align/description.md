# STAR Align

Aligns RNA-seq reads to a STAR index, writing a coordinate-sorted BAM and STAR's alignment log. Handles single- or paired-end reads, gzipped or not.
The index should be a value channel (e.g. pass it through .collect) so every sample can use it.
Homepage: https://github.com/alexdobin/STAR

## Input
- `reads` (fastq): tuple(sample, [R1] or [R1, R2]).
- `index` (star_index): tuple(id, STAR index folder) from STAR Index.

## Output
- `bam` (bam): tuple(sample, `<sample>.Aligned.sortedByCoord.out.bam`).
- `log` (star_log): tuple(sample, `<sample>.Log.final.out`), the alignment summary MultiQC reads.

## Parameters
- `--runThreadN` (integer, default: task.cpus): Number of threads.
- `--outSAMtype` (string, default in this module: BAM SortedByCoordinate): STAR's own default is SAM. BAM Unsorted skips sorting.
- `--readFilesCommand` (string, default in this module: gunzip -c for .gz files): How STAR reads compressed FASTQ.
- `--outFilterMultimapNmax` (integer, default: 10): Maximum number of places a read may align.
- `--quantMode` (string, default: none): GeneCounts also writes per-gene read counts.
- `--twopassMode` (string, default: None): Basic re-maps with junctions found in a first pass.
- `ext.args` (string): Extra options, set in nextflow.config or by editing this block's script.
