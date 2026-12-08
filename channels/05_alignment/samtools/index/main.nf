// Index a coordinate-sorted BAM, keeping the BAM and its .bai together.
process SAMTOOLS_INDEX {
    tag "${sample_id}"
    label 'process_low'
    conda 'bioconda::samtools=1.25'
    container 'quay.io/biocontainers/samtools:1.25--h9dcdb79_0'

    input:
    tuple val(sample_id), path(bam)

    output:
    tuple val(sample_id), path(bam), path("${bam}.bai"), emit: bam

    script:
    def args = task.ext.args ?: ''
    """
    samtools index -@ ${task.cpus} ${args} ${bam}
    """

    stub:
    """
    touch ${bam}.bai
    """
}
