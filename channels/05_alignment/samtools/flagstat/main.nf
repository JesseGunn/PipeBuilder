// Alignment statistics with samtools flagstat (writes to stdout).
process SAMTOOLS_FLAGSTAT {
    tag "${sample_id}"
    label 'process_single'
    conda 'bioconda::samtools=1.25'
    container 'quay.io/biocontainers/samtools:1.25--h9dcdb79_0'

    input:
    tuple val(sample_id), path(bam)

    output:
    tuple val(sample_id), path("${sample_id}_flagstat.txt"), emit: stats

    script:
    def args = task.ext.args ?: ''
    """
    samtools flagstat -@ ${task.cpus} ${args} ${bam} > ${sample_id}_flagstat.txt
    """

    stub:
    """
    touch ${sample_id}_flagstat.txt
    """
}
