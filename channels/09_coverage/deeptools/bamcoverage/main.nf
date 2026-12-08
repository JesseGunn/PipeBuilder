// Coverage track (bigWig) from an indexed BAM with deepTools bamCoverage.
process BAMCOVERAGE {
    tag "${sample_id}"
    label 'process_medium'
    conda 'bioconda::deeptools=4.1.0'
    container 'quay.io/biocontainers/deeptools:4.1.0--py313h9a1e870_1'

    input:
    tuple val(sample_id), path(bam), path(bai)

    output:
    tuple val(sample_id), path("${sample_id}.bw"), emit: bigwig

    script:
    def args = task.ext.args ?: ''
    """
    bamCoverage -b ${bam} -o ${sample_id}.bw -of bigwig -p ${task.cpus} ${args}
    """

    stub:
    """
    touch ${sample_id}.bw
    """
}
