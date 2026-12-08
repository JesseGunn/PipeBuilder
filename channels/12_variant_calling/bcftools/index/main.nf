// Index a bgzipped VCF with bcftools index (.tbi by default), keeping the VCF and its index together.
process BCFTOOLS_INDEX {
    tag "${id}"
    label 'process_single'
    conda 'bioconda::bcftools=1.25'
    container 'quay.io/biocontainers/bcftools:1.25--h118bc1c_1'

    input:
    tuple val(id), path(vcf)

    output:
    tuple val(id), path(vcf), path("${vcf}.tbi"), emit: vcf

    script:
    def args = task.ext.args ?: ''
    """
    bcftools index --threads ${task.cpus} --tbi ${args} ${vcf}
    """

    stub:
    """
    touch ${vcf}.tbi
    """
}
