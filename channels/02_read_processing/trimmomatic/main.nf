// Trim adapters and low-quality bases with Trimmomatic (steps from the Trimmomatic README).
// One FASTQ -> single-end mode; two -> paired-end mode (unpaired leftovers aren't emitted).
// The summary Trimmomatic prints to stderr is saved as the log.
process TRIMMOMATIC {
    tag "${sample_id}"
    label 'process_medium'
    conda 'bioconda::trimmomatic=0.41'
    container 'quay.io/biocontainers/trimmomatic:0.41--hdfd78af_0'

    input:
    tuple val(sample_id), path(reads)

    output:
    tuple val(sample_id), path("${sample_id}*_trimmed.fastq.gz"), emit: reads
    tuple val(sample_id), path("${sample_id}_trim.log"),          emit: log

    script:
    def se_steps = task.ext.args ?: 'ILLUMINACLIP:TruSeq3-SE.fa:2:30:10 LEADING:3 TRAILING:3 SLIDINGWINDOW:4:15 MINLEN:36'
    def pe_steps = task.ext.args ?: 'ILLUMINACLIP:TruSeq3-PE.fa:2:30:10:2:True LEADING:3 TRAILING:3 MINLEN:36'
    """
    set -- ${reads}
    if [ \$# -eq 2 ]; then
        trimmomatic PE -threads ${task.cpus} \$1 \$2 \\
            ${sample_id}_R1_trimmed.fastq.gz ${sample_id}_R1.unpaired.fastq.gz \\
            ${sample_id}_R2_trimmed.fastq.gz ${sample_id}_R2.unpaired.fastq.gz \\
            ${pe_steps} 2> ${sample_id}_trim.log
    else
        trimmomatic SE -threads ${task.cpus} \$1 ${sample_id}_trimmed.fastq.gz \\
            ${se_steps} 2> ${sample_id}_trim.log
    fi
    """

    stub:
    """
    set -- ${reads}
    if [ \$# -eq 2 ]; then
        touch ${sample_id}_R1_trimmed.fastq.gz ${sample_id}_R2_trimmed.fastq.gz
    else
        touch ${sample_id}_trimmed.fastq.gz
    fi
    touch ${sample_id}_trim.log
    """
}
