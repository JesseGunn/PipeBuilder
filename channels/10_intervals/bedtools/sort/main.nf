// Sort a BED or bedGraph file by chromosome and start position with bedtools sort.
process BEDTOOLS_SORT {
    tag "${id}"
    label 'process_single'
    conda 'bioconda::bedtools=2.31.1'
    container 'quay.io/biocontainers/bedtools:2.31.1--hf5e1c6e_2'

    input:
    tuple val(id), path(intervals)

    output:
    tuple val(id), path("${id}.sorted.${intervals.extension}"), emit: sorted

    script:
    def args = task.ext.args ?: ''
    """
    bedtools sort -i ${intervals} ${args} > ${id}.sorted.${intervals.extension}
    """

    stub:
    """
    touch ${id}.sorted.${intervals.extension}
    """
}
