// Count reads per gene with featureCounts (Subread) from aligned reads and a GTF annotation.
process SUBREAD_FEATURECOUNTS {
    tag "${sample_id}"
    label 'process_medium'
    conda 'bioconda::subread=2.1.1'
    container 'quay.io/biocontainers/subread:2.1.1--h577a1d6_0'

    input:
    tuple val(sample_id), path(bam)
    tuple val(gtf_id), path(annotation)

    output:
    tuple val(sample_id), path("${sample_id}.featureCounts.txt"),         emit: counts
    tuple val(sample_id), path("${sample_id}.featureCounts.txt.summary"), emit: summary

    script:
    def args = task.ext.args ?: ''
    """
    featureCounts -T ${task.cpus} -a ${annotation} -o ${sample_id}.featureCounts.txt ${args} ${bam}
    """

    stub:
    """
    touch ${sample_id}.featureCounts.txt ${sample_id}.featureCounts.txt.summary
    """
}
