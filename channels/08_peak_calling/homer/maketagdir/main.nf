// Build a HOMER tag directory from a BAM (HOMER reads BAM via samtools, so both are installed).
process HOMER_MAKETAGDIR {
    tag "${sample_id}"
    label 'process_low'
    conda 'bioconda::homer=5.1 bioconda::samtools=1.25'
    container 'community.wave.seqera.io/library/homer_samtools:268d27537effab63'

    input:
    tuple val(sample_id), path(bam)

    output:
    tuple val(sample_id), path("${sample_id}_tags"), emit: tagdir

    script:
    def args = task.ext.args ?: ''
    """
    makeTagDirectory ${sample_id}_tags ${args} ${bam}
    """

    stub:
    """
    mkdir ${sample_id}_tags
    touch ${sample_id}_tags/tagInfo.txt
    """
}
