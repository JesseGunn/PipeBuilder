// Adapter and quality trimming with Trim Galore (auto-detects Illumina, Nextera and small-RNA adapters).
// One FASTQ -> single-end; two -> paired-end (--paired).
process TRIMGALORE {
    tag "${sample_id}"
    label 'process_medium'
    conda 'bioconda::trim-galore=2.6.0'
    container 'quay.io/biocontainers/trim-galore:2.6.0--hf1b6044_1'

    input:
    tuple val(sample_id), path(reads)

    output:
    tuple val(sample_id), path("${sample_id}*.fq.gz"),              emit: reads
    tuple val(sample_id), path("*_trimming_report.txt"),            emit: log

    script:
    def args = task.ext.args ?: ''
    """
    set -- ${reads}
    if [ \$# -eq 2 ]; then
        trim_galore --paired --cores ${task.cpus} --gzip --basename ${sample_id} ${args} \$1 \$2
    else
        trim_galore --cores ${task.cpus} --gzip --basename ${sample_id} ${args} \$1
    fi
    """

    stub:
    """
    set -- ${reads}
    if [ \$# -eq 2 ]; then
        touch ${sample_id}_val_1.fq.gz ${sample_id}_val_2.fq.gz
        touch \$(basename \$1)_trimming_report.txt \$(basename \$2)_trimming_report.txt
    else
        touch ${sample_id}_trimmed.fq.gz \$(basename \$1)_trimming_report.txt
    fi
    """
}
