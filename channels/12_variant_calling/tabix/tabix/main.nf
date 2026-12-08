// Index a bgzipped, sorted VCF with tabix (.tbi), keeping the VCF and its index together.
process TABIX_TABIX {
    tag "${id}"
    label 'process_single'
    conda 'bioconda::htslib=1.25'
    container 'quay.io/biocontainers/htslib:1.25--ha79157c_0'

    input:
    tuple val(id), path(vcf)

    output:
    tuple val(id), path(vcf), path("${vcf}.tbi"), emit: vcf

    script:
    def args = task.ext.args ?: '-p vcf'
    """
    tabix ${args} ${vcf}
    """

    stub:
    """
    touch ${vcf}.tbi
    """
}
