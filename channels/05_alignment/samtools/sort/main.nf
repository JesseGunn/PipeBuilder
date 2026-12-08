// Sort a BAM by coordinate. Index it afterwards with SAMtools Index if a tool needs the .bai.
process SAMTOOLS_SORT {
    tag "${sample_id}"
    label 'process_medium'
    conda 'bioconda::samtools=1.25'
    container 'quay.io/biocontainers/samtools:1.25--h9dcdb79_0'

    input:
    tuple val(sample_id), path(bam)

    output:
    tuple val(sample_id), path("${sample_id}.sorted.bam"), emit: bam

    script:
    def args = task.ext.args ?: ''
    """
    samtools sort -@ ${task.cpus} ${args} -o ${sample_id}.sorted.bam ${bam}
    """

    stub:
    """
    touch ${sample_id}.sorted.bam
    """
}
