// Normalise variants with bcftools norm: left-align indels against the reference and split multiallelic sites.
process BCFTOOLS_NORM {
    tag "${id}"
    label 'process_single'
    conda 'bioconda::bcftools=1.25'
    container 'quay.io/biocontainers/bcftools:1.25--h118bc1c_1'

    input:
    tuple val(id), path(vcf)
    tuple val(ref_id), path(fasta)

    output:
    tuple val(id), path("${id}.norm.vcf.gz"), emit: vcf

    script:
    def args = task.ext.args ?: '-m -any'
    """
    bcftools norm --threads ${task.cpus} -f ${fasta} ${args} -Oz -o ${id}.norm.vcf.gz ${vcf}
    """

    stub:
    """
    touch ${id}.norm.vcf.gz
    """
}
