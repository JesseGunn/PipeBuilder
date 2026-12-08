// Merge several BAMs of one sample (e.g. from different lanes) into one with samtools merge.
process SAMTOOLS_MERGE {
    tag "${sample_id}"
    label 'process_low'
    conda 'bioconda::samtools=1.25'
    container 'quay.io/biocontainers/samtools:1.25--h9dcdb79_0'

    input:
    tuple val(sample_id), path(bams, stageAs: 'input/*')

    output:
    tuple val(sample_id), path("${sample_id}.merged.bam"), emit: bam

    script:
    def args = task.ext.args ?: ''
    """
    samtools merge --threads ${task.cpus} ${args} -o ${sample_id}.merged.bam input/*
    """

    stub:
    """
    touch ${sample_id}.merged.bam
    """
}
