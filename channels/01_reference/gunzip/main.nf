// Decompress a gzipped file (e.g. a downloaded genome.fa.gz or annotation.gtf.gz).
process GUNZIP {
    tag "${id}"
    label 'process_single'
    conda 'conda-forge::gzip=1.15'
    container 'community.wave.seqera.io/library/gzip:1.15--bd22698a9d1fc45c'

    input:
    tuple val(id), path(archive)

    output:
    tuple val(id), path("${archive.name - ~/\.gz$/}"), emit: file

    script:
    def args = task.ext.args ?: ''
    def unzipped = archive.name - ~/\.gz$/
    """
    gunzip -c ${args} ${archive} > ${unzipped}
    """

    stub:
    def unzipped = archive.name - ~/\.gz$/
    """
    touch ${unzipped}
    """
}
