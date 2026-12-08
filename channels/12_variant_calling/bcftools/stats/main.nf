// Variant statistics (counts, Ts/Tv, quality and depth distributions) with bcftools stats. MultiQC reads them.
process BCFTOOLS_STATS {
    tag "${id}"
    label 'process_single'
    conda 'bioconda::bcftools=1.25'
    container 'quay.io/biocontainers/bcftools:1.25--h118bc1c_1'

    input:
    tuple val(id), path(vcf)

    output:
    tuple val(id), path("${id}.bcftools_stats.txt"), emit: stats

    script:
    def args = task.ext.args ?: ''
    """
    bcftools stats ${args} ${vcf} > ${id}.bcftools_stats.txt
    """

    stub:
    """
    touch ${id}.bcftools_stats.txt
    """
}
