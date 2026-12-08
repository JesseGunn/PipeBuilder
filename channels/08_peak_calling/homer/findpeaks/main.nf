// Call peaks with HOMER findPeaks: IP tag directory vs input/control tag directory.
// -o is given explicitly (without it findPeaks writes to stdout).
process HOMER_FINDPEAKS {
    tag "${sample_id}"
    label 'process_low'
    conda 'bioconda::homer=5.1'
    container 'quay.io/biocontainers/homer:5.1--pl5321hc52dbad_1'

    input:
    tuple val(sample_id), path(ip)
    tuple val(control_id), path(control)

    output:
    tuple val(sample_id), path("${sample_id}_peaks.txt"), emit: peaks

    script:
    def args = task.ext.args ?: ''
    """
    findPeaks ${ip} -style factor -i ${control} -o ${sample_id}_peaks.txt ${args}
    """

    stub:
    """
    touch ${sample_id}_peaks.txt
    """
}
