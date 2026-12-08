// Overlap of two BED files with bedtools intersect (default: report the overlapping parts).
process BEDTOOLS_INTERSECT {
    tag "${a_id}"
    label 'process_single'
    conda 'bioconda::bedtools=2.31.1'
    container 'quay.io/biocontainers/bedtools:2.31.1--hf5e1c6e_2'

    input:
    tuple val(a_id), path(a)
    tuple val(b_id), path(b)

    output:
    tuple val(a_id), path("${a_id}_intersect.bed"), emit: bed

    script:
    def args = task.ext.args ?: ''
    """
    bedtools intersect ${args} -a ${a} -b ${b} > ${a_id}_intersect.bed
    """

    stub:
    """
    touch ${a_id}_intersect.bed
    """
}
