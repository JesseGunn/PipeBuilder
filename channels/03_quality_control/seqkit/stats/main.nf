// Read or sequence statistics (count, total length, N50, GC, quality) with seqkit stats, as a table.
process SEQKIT_STATS {
    tag "${sample_id}"
    label 'process_single'
    conda 'bioconda::seqkit=2.14.0'
    container 'quay.io/biocontainers/seqkit:2.14.0--hb192632_0'

    input:
    tuple val(sample_id), path(sequences)

    output:
    tuple val(sample_id), path("${sample_id}.seqkit_stats.tsv"), emit: stats

    script:
    def args = task.ext.args ?: ''
    """
    seqkit stats --tabular --all --threads ${task.cpus} ${args} ${sequences} > ${sample_id}.seqkit_stats.tsv
    """

    stub:
    """
    touch ${sample_id}.seqkit_stats.tsv
    """
}
