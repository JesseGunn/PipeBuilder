// Filter a BAM with samtools view (e.g. by mapping quality or flags). With no options it just copies the BAM.
process SAMTOOLS_VIEW {
    tag "${sample_id}"
    label 'process_low'
    conda 'bioconda::samtools=1.25'
    container 'quay.io/biocontainers/samtools:1.25--h9dcdb79_0'

    input:
    tuple val(sample_id), path(bam)

    output:
    tuple val(sample_id), path("${sample_id}.filtered.bam"), emit: bam

    script:
    def args = task.ext.args ?: '-q 10'
    """
    samtools view --threads ${task.cpus} -b ${args} -o ${sample_id}.filtered.bam ${bam}
    """

    stub:
    """
    touch ${sample_id}.filtered.bam
    """
}
