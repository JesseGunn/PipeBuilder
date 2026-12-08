// Coverage along the genome as a bedGraph from a sorted BAM with bedtools genomecov.
process BEDTOOLS_GENOMECOV {
    tag "${sample_id}"
    label 'process_single'
    conda 'bioconda::bedtools=2.31.1'
    container 'quay.io/biocontainers/bedtools:2.31.1--hf5e1c6e_2'

    input:
    tuple val(sample_id), path(bam)

    output:
    tuple val(sample_id), path("${sample_id}.bedGraph"), emit: bedgraph

    script:
    def args = task.ext.args ?: ''
    """
    bedtools genomecov -ibam ${bam} -bg ${args} > ${sample_id}.bedGraph
    """

    stub:
    """
    touch ${sample_id}.bedGraph
    """
}
