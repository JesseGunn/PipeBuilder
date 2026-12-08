// Sample correlation plot from a deepTools .npz matrix.
// --corMethod and --whatToPlot are required by deepTools; Spearman heatmap as in the deepTools docs.
process PLOTCORRELATION {
    label 'process_single'
    conda 'bioconda::deeptools=4.1.0'
    container 'quay.io/biocontainers/deeptools:4.1.0--py313h9a1e870_1'

    input:
    path(matrix)

    output:
    path("correlation_plot.png"), emit: plot

    script:
    def args = task.ext.args ?: ''
    """
    plotCorrelation -in ${matrix} --corMethod spearman --whatToPlot heatmap -o correlation_plot.png ${args}
    """

    stub:
    """
    touch correlation_plot.png
    """
}
