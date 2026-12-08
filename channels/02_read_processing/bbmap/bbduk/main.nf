// Adapter trimming and contaminant filtering with BBDuk (BBTools), using its built-in adapter list by default.
// One FASTQ -> single-end; two -> paired-end (in2/out2).
process BBMAP_BBDUK {
    tag "${sample_id}"
    label 'process_medium'
    conda 'bioconda::bbmap=40.05'
    container 'quay.io/biocontainers/bbmap:40.05--h09cc210_0'

    input:
    tuple val(sample_id), path(reads)

    output:
    tuple val(sample_id), path("${sample_id}*.bbduk.fastq.gz"), emit: reads
    tuple val(sample_id), path("${sample_id}.bbduk.log"),       emit: log

    script:
    def args = task.ext.args ?: 'ref=adapters ktrim=r k=23 mink=11 hdist=1 tpe tbo'
    def mem = task.memory ? "-Xmx${(task.memory.toMega() * 0.85) as int}m" : ''
    """
    set -- ${reads}
    if [ \$# -eq 2 ]; then
        bbduk.sh ${mem} in=\$1 in2=\$2 out=${sample_id}_R1.bbduk.fastq.gz out2=${sample_id}_R2.bbduk.fastq.gz \\
            threads=${task.cpus} ${args} 2> ${sample_id}.bbduk.log
    else
        bbduk.sh ${mem} in=\$1 out=${sample_id}.bbduk.fastq.gz threads=${task.cpus} ${args} 2> ${sample_id}.bbduk.log
    fi
    """

    stub:
    """
    set -- ${reads}
    if [ \$# -eq 2 ]; then
        touch ${sample_id}_R1.bbduk.fastq.gz ${sample_id}_R2.bbduk.fastq.gz
    else
        touch ${sample_id}.bbduk.fastq.gz
    fi
    touch ${sample_id}.bbduk.log
    """
}
