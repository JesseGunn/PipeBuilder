// Fast sequencing depth (coverage) summary from an indexed BAM with mosdepth.
process MOSDEPTH {
    tag "${sample_id}"
    label 'process_medium'
    conda 'bioconda::mosdepth=0.3.14'
    container 'quay.io/biocontainers/mosdepth:0.3.14--h87be163_2'

    input:
    tuple val(sample_id), path(bam), path(bai)

    output:
    tuple val(sample_id), path("${sample_id}.mosdepth.summary.txt"),     emit: summary
    tuple val(sample_id), path("${sample_id}.mosdepth.global.dist.txt"), emit: dist
    tuple val(sample_id), path("${sample_id}.per-base.bed.gz"),          emit: per_base

    script:
    def args = task.ext.args ?: ''
    """
    mosdepth --threads ${task.cpus} ${args} ${sample_id} ${bam}
    """

    stub:
    """
    touch ${sample_id}.mosdepth.summary.txt ${sample_id}.mosdepth.global.dist.txt ${sample_id}.per-base.bed.gz
    """
}
