// Convert a HOMER peak file to BED (pos2bed.pl writes to stdout).
process HOMER_POS2BED {
    tag "${sample_id}"
    label 'process_single'
    conda 'bioconda::homer=5.1'
    container 'quay.io/biocontainers/homer:5.1--pl5321hc52dbad_1'

    input:
    tuple val(sample_id), path(peaks)

    output:
    tuple val(sample_id), path("${sample_id}_peaks.bed"), emit: bed

    script:
    def args = task.ext.args ?: ''
    """
    pos2bed.pl ${args} ${peaks} > ${sample_id}_peaks.bed
    """

    stub:
    """
    touch ${sample_id}_peaks.bed
    """
}
