// Signal of one bigWig over a set of regions, in deepTools' default scale-regions mode.
process COMPUTEMATRIX {
    tag "${sample_id}"
    label 'process_medium'
    conda 'bioconda::deeptools=4.1.0'
    container 'quay.io/biocontainers/deeptools:4.1.0--py313h9a1e870_1'

    input:
    tuple val(sample_id), path(bigwig)
    tuple val(regions_id), path(regions)

    output:
    tuple val(sample_id), path("${sample_id}_matrix.gz"), emit: matrix

    script:
    def args = task.ext.args ?: ''
    """
    computeMatrix scale-regions -S ${bigwig} -R ${regions} -o ${sample_id}_matrix.gz -p ${task.cpus} ${args}
    """

    stub:
    """
    touch ${sample_id}_matrix.gz
    """
}
