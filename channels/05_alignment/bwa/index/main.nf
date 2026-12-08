// Build a BWA index. The index files share the prefix "index" inside bwa_index/.
process BWA_INDEX {
    tag "${id}"
    label 'process_high'
    conda 'bioconda::bwa=0.7.19'
    container 'quay.io/biocontainers/bwa:0.7.19--h577a1d6_1'

    input:
    tuple val(id), path(reference)

    output:
    tuple val(id), path("bwa_index"), emit: index

    script:
    def args = task.ext.args ?: ''
    """
    mkdir bwa_index
    bwa index ${args} -p bwa_index/index ${reference}
    """

    stub:
    """
    mkdir bwa_index
    touch bwa_index/index.amb bwa_index/index.ann bwa_index/index.bwt bwa_index/index.pac bwa_index/index.sa
    """
}
