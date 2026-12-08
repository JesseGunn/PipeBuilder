// Mark PCR/optical duplicate reads with Picard MarkDuplicates (input must be sorted by coordinate).
process PICARD_MARKDUPLICATES {
    tag "${sample_id}"
    label 'process_medium'
    conda 'bioconda::picard=3.5.0'
    container 'quay.io/biocontainers/picard:3.5.0--hdfd78af_1'

    input:
    tuple val(sample_id), path(bam)

    output:
    tuple val(sample_id), path("${sample_id}.markdup.bam"),         emit: bam
    tuple val(sample_id), path("${sample_id}.markdup.metrics.txt"), emit: metrics

    script:
    def args = task.ext.args ?: ''
    def mem = task.memory ? "-Xmx${(task.memory.toMega() * 0.85) as int}m" : ''
    """
    picard ${mem} MarkDuplicates --INPUT ${bam} --OUTPUT ${sample_id}.markdup.bam \\
        --METRICS_FILE ${sample_id}.markdup.metrics.txt --ASSUME_SORT_ORDER coordinate ${args}
    """

    stub:
    """
    touch ${sample_id}.markdup.bam ${sample_id}.markdup.metrics.txt
    """
}
