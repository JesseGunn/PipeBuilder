# SAMtools View

Filters alignments, e.g. keeping only confidently mapped reads (`-q 10`), properly paired reads (`-f 2`) or dropping duplicates (`-F 1024`). The module keeps reads with mapping quality 10 or more unless you set your own options.
The order of the input is kept, so a sorted BAM stays sorted.
Homepage: https://www.htslib.org/doc/samtools-view.html

## Input
- `bam` (bam): tuple(sample, BAM).

## Output
- `bam` (bam): tuple(sample, `<sample>.filtered.bam`).

## Parameters
- `-q` (integer, default in this module: 10): Skip alignments with mapping quality below this. Setting ext.args replaces it.
- `-f` (integer): Keep only reads with all these flags (2 = properly paired).
- `-F` (integer): Drop reads with any of these flags (4 = unmapped, 256 = secondary, 1024 = duplicate).
- `--threads` (integer, default: task.cpus): Extra threads for compression.
- `ext.args` (string): Extra options, set in nextflow.config or by editing this block's script.
