// Merge overlapping or nearby intervals in a sorted BED file with bedtools merge.
process BEDTOOLS_MERGE {
    tag "${id}"
    label 'process_single'
    conda 'bioconda::bedtools=2.31.1'
    container 'quay.io/biocontainers/bedtools:2.31.1--hf5e1c6e_2'

    input:
    tuple val(id), path(bed)

    output:
    tuple val(id), path("${id}.merged.bed"), emit: bed

    script:
    def args = task.ext.args ?: ''
    """
    bedtools merge -i ${bed} ${args} > ${id}.merged.bed
    """

    stub:
    """
    touch ${id}.merged.bed
    """
}
