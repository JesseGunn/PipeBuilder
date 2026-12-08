// Adapter and quality trimming with fastp, which also writes a QC report (HTML + JSON for MultiQC).
// One FASTQ -> single-end; two -> paired-end (adapters for paired-end are found from the read overlap).
process FASTP {
    tag "${sample_id}"
    label 'process_medium'
    conda 'bioconda::fastp=1.4.0'
    container 'quay.io/biocontainers/fastp:1.4.0--h43da1c4_0'

    input:
    tuple val(sample_id), path(reads)

    output:
    tuple val(sample_id), path("${sample_id}*.fastp.fastq.gz"), emit: reads
    tuple val(sample_id), path("${sample_id}.fastp.json"),      emit: json
    tuple val(sample_id), path("${sample_id}.fastp.html"),      emit: html
    tuple val(sample_id), path("${sample_id}.fastp.log"),       emit: log

    script:
    def args = task.ext.args ?: ''
    """
    set -- ${reads}
    if [ \$# -eq 2 ]; then
        fastp --in1 \$1 --in2 \$2 \\
            --out1 ${sample_id}_R1.fastp.fastq.gz --out2 ${sample_id}_R2.fastp.fastq.gz \\
            --detect_adapter_for_pe --thread ${task.cpus} \\
            --json ${sample_id}.fastp.json --html ${sample_id}.fastp.html ${args} 2> ${sample_id}.fastp.log
    else
        fastp --in1 \$1 --out1 ${sample_id}.fastp.fastq.gz --thread ${task.cpus} \\
            --json ${sample_id}.fastp.json --html ${sample_id}.fastp.html ${args} 2> ${sample_id}.fastp.log
    fi
    """

    stub:
    """
    set -- ${reads}
    if [ \$# -eq 2 ]; then
        touch ${sample_id}_R1.fastp.fastq.gz ${sample_id}_R2.fastp.fastq.gz
    else
        touch ${sample_id}.fastp.fastq.gz
    fi
    touch ${sample_id}.fastp.json ${sample_id}.fastp.html ${sample_id}.fastp.log
    """
}
