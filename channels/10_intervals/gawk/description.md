# gawk

Runs an awk program over a text file, for the small reformatting steps pipelines often need: picking or reordering columns, filtering lines, adding a "chr" prefix, turning a table into BED.
Set the program with `ext.program` (e.g. `$5 > 10 { print $1, $2, $3 }`) and the output extension with `ext.suffix`. The program can't contain single quotes. Use `-F` / `-v OFS=` in ext.args for the field separators.
Homepage: https://www.gnu.org/software/gawk/manual/gawk.html

## Input
- `input` (any): tuple(id, text file).

## Output
- `output` (any): tuple(id, `<id>.<suffix>`).

## Parameters
- `ext.program` (string, default: { print }): The awk program.
- `ext.suffix` (string, default: txt): Output file extension, e.g. bed or tsv.
- `-F` (string, default: whitespace): Input field separator, e.g. -F '\t'.
- `-v OFS=` (string, default: space): Output field separator.
- `ext.args` (string): Extra options, set in nextflow.config or by editing this block's script.
