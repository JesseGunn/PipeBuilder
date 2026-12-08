// Index a FASTA with samtools faidx (.fai). GATK, bcftools and many viewers need it next to the FASTA.
process SAMTOOLS_FAIDX {
    tag "${id}"
    label 'process_single'
    conda 'bioconda::samtools=1.25'
    container 'quay.io/biocontainers/samtools:1.25--h9dcdb79_0'

    input:
    tuple val(id), path(fasta)

    output:
    tuple val(id), path("${fasta}.fai"), emit: fai

    script:
    def args = task.ext.args ?: ''
    """
    samtools faidx ${args} ${fasta}
    """

    stub:
    """
    touch ${fasta}.fai
    """
}
