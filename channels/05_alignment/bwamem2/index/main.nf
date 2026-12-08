// Build a BWA-MEM2 index. The index files share the prefix "index" inside bwamem2_index/.
process BWAMEM2_INDEX {
    tag "${id}"
    label 'process_high'
    conda 'bioconda::bwa-mem2=2.3'
    container 'quay.io/biocontainers/bwa-mem2:2.3--he70b90d_0'

    input:
    tuple val(id), path(reference)

    output:
    tuple val(id), path("bwamem2_index"), emit: index

    script:
    def args = task.ext.args ?: ''
    """
    mkdir bwamem2_index
    bwa-mem2 index ${args} -p bwamem2_index/index ${reference}
    """

    stub:
    """
    mkdir bwamem2_index
    touch bwamem2_index/index.0123 bwamem2_index/index.amb bwamem2_index/index.ann bwamem2_index/index.bwt.2bit.64 bwamem2_index/index.pac
    """
}
