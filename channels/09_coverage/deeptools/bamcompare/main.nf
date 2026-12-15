// ChIP signal normalised to its input/control as a bigWig (log2 ratio by default) with deepTools bamCompare.
process BAMCOMPARE {
    tag "${sample_id}"
    label 'process_medium'
    conda 'bioconda::deeptools=4.1.0'
    container 'quay.io/biocontainers/deeptools:4.1.0--py313h9a1e870_1'

    input:
    tuple val(sample_id), path(ip_bam), path(ip_bai)
    tuple val(control_id), path(control_bam), path(control_bai)

    output:
    tuple val(sample_id), path("${sample_id}_vs_control.bw"), emit: bigwig

    script:
    def args = task.ext.args ?: ''
    """
    bamCompare -b1 ${ip_bam} -b2 ${control_bam} -o ${sample_id}_vs_control.bw -of bigwig -p ${task.cpus} ${args}
    """

    stub:
    """
    touch ${sample_id}_vs_control.bw
    """
}
