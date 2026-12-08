// Align long reads (or assemblies) with minimap2 and convert the SAM output to BAM.
// The reference can be a FASTA or a .mmi index from minimap2 Index.
process MINIMAP2_ALIGN {
    tag "${sample_id}"
    label 'process_high'
    conda 'bioconda::minimap2=2.31 bioconda::samtools=1.25'
    container 'community.wave.seqera.io/library/minimap2_samtools:183c79b1599baae5'

    input:
    tuple val(sample_id), path(reads)
    tuple val(ref_id), path(reference)

    output:
    tuple val(sample_id), path("${sample_id}.bam"), emit: bam

    script:
    def args = task.ext.args ?: '-x map-ont'
    """
    minimap2 -t ${task.cpus} -a -R "@RG\\tID:${sample_id}\\tSM:${sample_id}" ${args} ${reference} ${reads} \\
        | samtools view -b -o ${sample_id}.bam -
    """

    stub:
    """
    touch ${sample_id}.bam
    """
}
