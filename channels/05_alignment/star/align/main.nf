// Align RNA-seq reads with STAR to a coordinate-sorted BAM.
// Gzipped reads are read with gunzip -c (more portable than zcat).
process STAR_ALIGN {
    tag "${sample_id}"
    label 'process_high'
    conda 'bioconda::star=2.7.11b'
    container 'quay.io/biocontainers/star:2.7.11b--h5ca1c30_8'

    input:
    tuple val(sample_id), path(reads)
    tuple val(index_id), path(index)

    output:
    tuple val(sample_id), path("${sample_id}.Aligned.sortedByCoord.out.bam"), emit: bam
    tuple val(sample_id), path("${sample_id}.Log.final.out"),                 emit: log

    script:
    def args = task.ext.args ?: ''
    def gz = reads.toString().endsWith('.gz') ? '--readFilesCommand gunzip -c' : ''
    """
    STAR --runThreadN ${task.cpus} \\
        --genomeDir ${index} \\
        --readFilesIn ${reads} \\
        ${gz} \\
        --outSAMtype BAM SortedByCoordinate \\
        --outFileNamePrefix ${sample_id}. \\
        ${args}
    """

    stub:
    """
    touch ${sample_id}.Aligned.sortedByCoord.out.bam
    touch ${sample_id}.Log.final.out
    """
}
