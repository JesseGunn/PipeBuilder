// Filter or subset a VCF with bcftools view (e.g. PASS variants only, SNPs only). With no options it just copies it.
process BCFTOOLS_VIEW {
    tag "${id}"
    label 'process_single'
    conda 'bioconda::bcftools=1.25'
    container 'quay.io/biocontainers/bcftools:1.25--h118bc1c_1'

    input:
    tuple val(id), path(vcf)

    output:
    tuple val(id), path("${id}.filtered.vcf.gz"), emit: vcf

    script:
    def args = task.ext.args ?: ''
    """
    bcftools view --threads ${task.cpus} ${args} -Oz -o ${id}.filtered.vcf.gz ${vcf}
    """

    stub:
    """
    touch ${id}.filtered.vcf.gz
    """
}
