// Plot BUSCO completeness with `busco --plot` (BUSCO v6).
// busco --plot reads every short_summary.*.json in a folder and writes busco_figure.png there.
process BUSCO_PLOT {
    tag "${sample_id}"
    label 'process_single'
    conda 'bioconda::busco=6.1.0'
    container 'quay.io/biocontainers/busco:6.1.0--pyhdfd78af_2'

    input:
    tuple val(sample_id), path(results)

    output:
    tuple val(sample_id), path("busco_plot_${sample_id}/busco_figure*.png"), emit: plot

    script:
    """
    mkdir busco_plot_${sample_id}
    cp ${results}/short_summary.*.json busco_plot_${sample_id}/
    busco --plot busco_plot_${sample_id}
    """

    stub:
    """
    mkdir busco_plot_${sample_id}
    touch busco_plot_${sample_id}/busco_figure.png
    """
}
