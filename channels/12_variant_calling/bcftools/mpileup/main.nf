// Call SNPs and small indels with bcftools mpileup | bcftools call (multiallelic caller, variant sites only).
process BCFTOOLS_MPILEUP {
    tag "${sample_id}"
    label 'process_medium'
    conda 'bioconda::bcftools=1.25'
    container 'quay.io/biocontainers/bcftools:1.25--h118bc1c_1'

    input:
    tuple val(sample_id), path(bam), path(bai)
    tuple val(ref_id), path(fasta)

    output:
    tuple val(sample_id), path("${sample_id}.vcf.gz"), emit: vcf

    script:
    def args = task.ext.args ?: ''
    def args_call = task.ext.args2 ?: '-mv'
    """
    bcftools mpileup --threads ${task.cpus} -f ${fasta} -a AD,DP ${args} ${bam} \\
        | bcftools call --threads ${task.cpus} ${args_call} -Oz -o ${sample_id}.vcf.gz
    """

    stub:
    """
    touch ${sample_id}.vcf.gz
    """
}
