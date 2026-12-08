// Align short reads with BWA-MEM and convert the SAM output to BAM.
// A read group (ID and SM = sample name) is added, which GATK needs. Two FASTQ files -> paired-end.
process BWA_MEM {
    tag "${sample_id}"
    label 'process_high'
    conda 'bioconda::bwa=0.7.19 bioconda::samtools=1.25'
    container 'community.wave.seqera.io/library/bwa_samtools:8841398d6243a126'

    input:
    tuple val(sample_id), path(reads)
    tuple val(index_id), path(index)

    output:
    tuple val(sample_id), path("${sample_id}.bam"), emit: bam

    script:
    def args = task.ext.args ?: ''
    """
    bwa mem -t ${task.cpus} -R "@RG\\tID:${sample_id}\\tSM:${sample_id}" ${args} ${index}/index ${reads} \\
        | samtools view -b -o ${sample_id}.bam -
    """

    stub:
    """
    touch ${sample_id}.bam
    """
}
