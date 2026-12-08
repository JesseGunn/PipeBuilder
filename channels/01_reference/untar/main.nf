// Unpack a .tar / .tar.gz archive into a folder (e.g. a prebuilt index or a Kraken2 database).
// If everything in the archive sits in one top folder, that folder's contents are unpacked directly.
process UNTAR {
    tag "${id}"
    label 'process_single'
    conda 'conda-forge::tar=1.35'
    container 'community.wave.seqera.io/library/tar:1.35--09b82e73f3801b89'

    input:
    tuple val(id), path(archive)

    output:
    tuple val(id), path("${archive.name - ~/\.(tar\.gz|tgz|tar\.bz2|tar\.xz|tar)$/}"), emit: folder

    script:
    def args = task.ext.args ?: ''
    def prefix = archive.name.replaceAll(/\.(tar\.gz|tgz|tar\.bz2|tar\.xz|tar)$/, '')
    """
    mkdir ${prefix}
    top=\$(tar -tf ${archive} | cut -d/ -f1 | sort -u | wc -l)
    if [ "\$top" -eq 1 ]; then strip=1; else strip=0; fi
    tar -xf ${archive} -C ${prefix} --strip-components \$strip ${args}
    """

    stub:
    def prefix = archive.name.replaceAll(/\.(tar\.gz|tgz|tar\.bz2|tar\.xz|tar)$/, '')
    """
    mkdir ${prefix}
    touch ${prefix}/placeholder
    """
}
