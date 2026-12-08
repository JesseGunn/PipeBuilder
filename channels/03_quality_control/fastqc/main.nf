// Read quality report with FastQC. Accepts one or more FASTQ files per sample.
process FASTQC {
    tag "${sample_id}"
    label 'process_single'
    conda 'bioconda::fastqc=0.13.0'
    container 'quay.io/biocontainers/fastqc:0.13.0--hdfd78af_0'

    input:
    tuple val(sample_id), path(reads)

    output:
    tuple val(sample_id), path("*_fastqc.html"), emit: html
    tuple val(sample_id), path("*_fastqc.zip"),  emit: zip

    script:
    def args = task.ext.args ?: ''
    """
    fastqc --threads ${task.cpus} ${args} ${reads}
    """

    // Placeholders named after each read file, as FastQC names its reports (reads_R1.fastq.gz -> reads_R1_fastqc.zip)
    stub:
    """
    for f in ${reads}; do
        name=\$(basename "\$f")
        name=\${name%.gz}; name=\${name%.fastq}; name=\${name%.fq}
        touch "\${name}_fastqc.html" "\${name}_fastqc.zip"
    done
    """
}
