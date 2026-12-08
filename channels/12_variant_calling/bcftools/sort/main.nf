// Sort a VCF by position with bcftools sort.
process BCFTOOLS_SORT {
    tag "${id}"
    label 'process_single'
    conda 'bioconda::bcftools=1.25'
    container 'quay.io/biocontainers/bcftools:1.25--h118bc1c_1'

    input:
    tuple val(id), path(vcf)

    output:
    tuple val(id), path("${id}.sorted.vcf.gz"), emit: vcf

    script:
    def args = task.ext.args ?: ''
    """
    bcftools sort ${args} -T . -Oz -o ${id}.sorted.vcf.gz ${vcf}
    """

    stub:
    """
    touch ${id}.sorted.vcf.gz
    """
}
