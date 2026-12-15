// Heatmap (with summary profile on top) of a deepTools computeMatrix matrix.
process PLOTHEATMAP {
    tag "${sample_id}"
    label 'process_single'
    conda 'bioconda::deeptools=4.1.0'
    container 'quay.io/biocontainers/deeptools:4.1.0--py313h9a1e870_1'

    input:
    tuple val(sample_id), path(matrix)

    output:
    tuple val(sample_id), path("${sample_id}_heatmap.png"), emit: plot

    script:
    def args = task.ext.args ?: ''
    """
    plotHeatmap -m ${matrix} -o ${sample_id}_heatmap.png ${args}
    """

    stub:
    """
    touch ${sample_id}_heatmap.png
    """
}
