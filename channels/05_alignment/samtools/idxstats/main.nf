// Reads per chromosome/contig with samtools idxstats (needs an indexed BAM).
process SAMTOOLS_IDXSTATS {
    tag "${sample_id}"
    label 'process_single'
    conda 'bioconda::samtools=1.25'
    container 'quay.io/biocontainers/samtools:1.25--h9dcdb79_0'

    input:
    tuple val(sample_id), path(bam), path(bai)

    output:
    tuple val(sample_id), path("${sample_id}.idxstats"), emit: idxstats

    script:
    def args = task.ext.args ?: ''
    """
    samtools idxstats ${args} ${bam} > ${sample_id}.idxstats
    """

    stub:
    """
    touch ${sample_id}.idxstats
    """
}
