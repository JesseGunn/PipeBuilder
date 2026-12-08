// Remove PCR duplicates using UMIs with UMI-tools dedup (reads need UMIs in their names from UMI-tools extract).
process UMITOOLS_DEDUP {
    tag "${sample_id}"
    label 'process_medium'
    conda 'bioconda::umi_tools=1.1.6'
    container 'quay.io/biocontainers/umi_tools:1.1.6--py39hbcbf7aa_0'

    input:
    tuple val(sample_id), path(bam), path(bai)

    output:
    tuple val(sample_id), path("${sample_id}.dedup.bam"), emit: bam
    tuple val(sample_id), path("${sample_id}.dedup.log"), emit: log

    script:
    def args = task.ext.args ?: ''
    """
    umi_tools dedup -I ${bam} -S ${sample_id}.dedup.bam ${args} > ${sample_id}.dedup.log
    """

    stub:
    """
    touch ${sample_id}.dedup.bam ${sample_id}.dedup.log
    """
}
