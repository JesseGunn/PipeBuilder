// Align short reads with Bowtie2 and convert the SAM output to BAM.
// Two FASTQ files -> paired-end (-1/-2); one file -> single-end (-U).
process BOWTIE2_ALIGN {
    tag "${sample_id}"
    label 'process_high'
    conda 'bioconda::bowtie2=2.5.5 bioconda::samtools=1.25'
    container 'community.wave.seqera.io/library/bowtie2_samtools:f1b94ac6724d2844'

    input:
    tuple val(sample_id), path(reads)
    tuple val(index_id), path(index)

    output:
    tuple val(sample_id), path("${sample_id}.bam"), emit: bam

    script:
    def args = task.ext.args ?: ''
    """
    set -- ${reads}
    if [ \$# -eq 2 ]; then reads_args="-1 \$1 -2 \$2"; else reads_args="-U \$1"; fi
    bowtie2 -p ${task.cpus} ${args} -x ${index}/index \$reads_args \\
        | samtools view -b -o ${sample_id}.bam -
    """

    stub:
    """
    touch ${sample_id}.bam
    """
}
