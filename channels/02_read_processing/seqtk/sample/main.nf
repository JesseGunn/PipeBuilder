// Randomly subsample reads with seqtk sample (the same seed keeps read pairs together).
process SEQTK_SAMPLE {
    tag "${sample_id}"
    label 'process_single'
    conda 'bioconda::seqtk=1.5'
    container 'quay.io/biocontainers/seqtk:1.5--h577a1d6_1'

    input:
    tuple val(sample_id), path(reads)

    output:
    tuple val(sample_id), path("${sample_id}*.sub.fastq.gz"), emit: reads

    script:
    def args = task.ext.args ?: '-s100'
    def size = task.ext.size ?: 1000000
    """
    set -- ${reads}
    if [ \$# -eq 2 ]; then
        seqtk sample ${args} \$1 ${size} | gzip > ${sample_id}_R1.sub.fastq.gz
        seqtk sample ${args} \$2 ${size} | gzip > ${sample_id}_R2.sub.fastq.gz
    else
        seqtk sample ${args} \$1 ${size} | gzip > ${sample_id}.sub.fastq.gz
    fi
    """

    stub:
    """
    set -- ${reads}
    if [ \$# -eq 2 ]; then
        touch ${sample_id}_R1.sub.fastq.gz ${sample_id}_R2.sub.fastq.gz
    else
        touch ${sample_id}.sub.fastq.gz
    fi
    """
}
