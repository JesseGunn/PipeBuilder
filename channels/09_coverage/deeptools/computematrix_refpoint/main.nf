// Signal of one or more bigWigs around a reference point (TSS by default) with deepTools computeMatrix reference-point.
process COMPUTEMATRIX_REFPOINT {
    tag "${sample_id}"
    label 'process_medium'
    conda 'bioconda::deeptools=4.1.0'
    container 'quay.io/biocontainers/deeptools:4.1.0--py313h9a1e870_1'

    input:
    tuple val(sample_id), path(bigwig)
    tuple val(regions_id), path(regions)

    output:
    tuple val(sample_id), path("${sample_id}_matrix.gz"), emit: matrix
    tuple val(sample_id), path("${sample_id}_sorted_regions.bed"), emit: sorted_regions

    script:
    def args = task.ext.args ?: '--referencePoint TSS -b 1000 -a 1000 --skipZeros'
    """
    computeMatrix reference-point -S ${bigwig} -R ${regions} -o ${sample_id}_matrix.gz --outFileSortedRegions ${sample_id}_sorted_regions.bed -p ${task.cpus} ${args}
    """

    stub:
    """
    touch ${sample_id}_matrix.gz ${sample_id}_sorted_regions.bed
    """
}
