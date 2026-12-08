// Compress a file with bgzip (block gzip), which tabix, bcftools and samtools faidx can index.
process TABIX_BGZIP {
    tag "${id}"
    label 'process_single'
    conda 'bioconda::htslib=1.25'
    container 'quay.io/biocontainers/htslib:1.25--ha79157c_0'

    input:
    tuple val(id), path(input)

    output:
    tuple val(id), path("${input}.gz"), emit: file

    script:
    def args = task.ext.args ?: ''
    """
    bgzip --threads ${task.cpus} -c ${args} ${input} > ${input}.gz
    """

    stub:
    """
    touch ${input}.gz
    """
}
