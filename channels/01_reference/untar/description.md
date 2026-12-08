# untar

Unpacks a tar archive (`.tar`, `.tar.gz`, `.tgz`, `.tar.bz2`, `.tar.xz`) into a folder named after the archive, e.g. a prebuilt index, a Kraken2 database or a BUSCO lineage.
If the archive holds a single top-level folder, its contents go straight into the output folder, so `k2_standard.tar.gz` gives `k2_standard/hash.k2d`, not `k2_standard/k2_standard/hash.k2d`.
Homepage: https://www.gnu.org/software/tar/

## Input
- `archive` (any): tuple(id, tar archive).

## Output
- `folder` (any): tuple(id, `<archive name>/` folder with the unpacked files).

## Parameters
- `--strip-components` (integer, default in this module: 1 when the archive has one top folder, else 0): Leading folder levels to drop.
- `ext.args` (string): Extra options, set in nextflow.config or by editing this block's script.
