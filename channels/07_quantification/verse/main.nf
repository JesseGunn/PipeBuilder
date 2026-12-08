// Count reads per gene with VERSE. -S: the BAM is coordinate-sorted (as STAR writes it).
// Outputs are named <prefix>.<feature type>.txt, so <sample>.exon.txt by default.
process VERSE {
    tag "${sample_id}"
    label 'process_medium'
    conda 'bioconda::verse=0.1.5'
    container 'quay.io/biocontainers/verse:0.1.5--hed695b0_4'

    input:
    tuple val(sample_id), path(bam)
    tuple val(gtf_id), path(annotation)

    output:
    tuple val(sample_id), path("${sample_id}.exon.txt"),         emit: counts
    tuple val(sample_id), path("${sample_id}.exon.summary.txt"), emit: summary

    script:
    def args = task.ext.args ?: ''
    """
    verse -S -T ${task.cpus} -a ${annotation} -o ${sample_id} ${args} ${bam}
    """

    stub:
    """
    touch ${sample_id}.exon.txt
    touch ${sample_id}.exon.summary.txt
    """
}
