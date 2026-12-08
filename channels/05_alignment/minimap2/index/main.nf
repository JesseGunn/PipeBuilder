// Build a minimap2 index (.mmi) for a preset, so the reference isn't re-indexed for every sample.
process MINIMAP2_INDEX {
    tag "${id}"
    label 'process_medium'
    conda 'bioconda::minimap2=2.31'
    container 'quay.io/biocontainers/minimap2:2.31--h118bc1c_0'

    input:
    tuple val(id), path(reference)

    output:
    tuple val(id), path("${id}.mmi"), emit: index

    script:
    def args = task.ext.args ?: '-x map-ont'
    """
    minimap2 -t ${task.cpus} ${args} -d ${id}.mmi ${reference}
    """

    stub:
    """
    touch ${id}.mmi
    """
}
