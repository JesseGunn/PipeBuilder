# bgzip

Compresses a file with bgzip, a gzip variant made of independent blocks. It reads like an ordinary .gz, but tabix, bcftools and samtools faidx can index it to jump to any region. Use it on plain VCF, BED, GFF or FASTA before indexing.
The output type is `any`: check that the file is what the next block expects.
Homepage: https://www.htslib.org/doc/bgzip.html

## Input
- `input` (any): tuple(id, uncompressed file).

## Output
- `file` (any): tuple(id, `<input>.gz`).

## Parameters
- `--threads` (integer, default: task.cpus): Compression threads.
- `-l` (integer, default: 6): Compression level (0-9).
- `ext.args` (string): Extra options, set in nextflow.config or by editing this block's script.
