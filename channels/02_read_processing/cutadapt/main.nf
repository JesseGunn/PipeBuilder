// Remove adapter sequences with cutadapt. The default adapter is the Illumina TruSeq one (AGATCGGAAGAGC).
// One FASTQ -> single-end; two -> paired-end (the same adapter is cut from read 2 with -A).
process CUTADAPT {
    tag "${sample_id}"
    label 'process_medium'
    conda 'bioconda::cutadapt=5.2'
    container 'quay.io/biocontainers/cutadapt:5.2--py39hbcbf7aa_0'

    input:
    tuple val(sample_id), path(reads)

    output:
    tuple val(sample_id), path("${sample_id}*.trim.fastq.gz"), emit: reads
    tuple val(sample_id), path("${sample_id}.cutadapt.log"),   emit: log

    script:
    def args = task.ext.args ?: '-a AGATCGGAAGAGC'
    def args_pe = task.ext.args ?: '-a AGATCGGAAGAGC -A AGATCGGAAGAGC'
    """
    set -- ${reads}
    if [ \$# -eq 2 ]; then
        cutadapt --cores ${task.cpus} ${args_pe} \\
            -o ${sample_id}_R1.trim.fastq.gz -p ${sample_id}_R2.trim.fastq.gz \$1 \$2 > ${sample_id}.cutadapt.log
    else
        cutadapt --cores ${task.cpus} ${args} -o ${sample_id}.trim.fastq.gz \$1 > ${sample_id}.cutadapt.log
    fi
    """

    stub:
    """
    set -- ${reads}
    if [ \$# -eq 2 ]; then
        touch ${sample_id}_R1.trim.fastq.gz ${sample_id}_R2.trim.fastq.gz
    else
        touch ${sample_id}.trim.fastq.gz
    fi
    touch ${sample_id}.cutadapt.log
    """
}
