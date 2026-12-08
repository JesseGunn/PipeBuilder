// Detailed alignment statistics with samtools stats (MultiQC reads them).
process SAMTOOLS_STATS {
    tag "${sample_id}"
    label 'process_single'
    conda 'bioconda::samtools=1.25'
    container 'quay.io/biocontainers/samtools:1.25--h9dcdb79_0'

    input:
    tuple val(sample_id), path(bam)

    output:
    tuple val(sample_id), path("${sample_id}.stats"), emit: stats

    script:
    def args = task.ext.args ?: ''
    """
    samtools stats --threads ${task.cpus} ${args} ${bam} > ${sample_id}.stats
    """

    stub:
    """
    touch ${sample_id}.stats
    """
}
