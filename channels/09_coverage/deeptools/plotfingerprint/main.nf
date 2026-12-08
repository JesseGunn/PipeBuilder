// ChIP-seq fingerprint plot for one indexed BAM (the .bai is staged next to it).
process PLOTFINGERPRINT {
    tag "${sample_id}"
    label 'process_medium'
    conda 'bioconda::deeptools=4.1.0'
    container 'quay.io/biocontainers/deeptools:4.1.0--py313h9a1e870_1'

    input:
    tuple val(sample_id), path(bam), path(bai)

    output:
    tuple val(sample_id), path("${sample_id}_fingerprint.png"), emit: plot

    script:
    def args = task.ext.args ?: ''
    """
    plotFingerprint -b ${bam} --plotFile ${sample_id}_fingerprint.png -p ${task.cpus} ${args}
    """

    stub:
    """
    touch ${sample_id}_fingerprint.png
    """
}
