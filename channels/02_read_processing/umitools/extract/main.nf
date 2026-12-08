// Move the UMI from the start of each read into the read name with UMI-tools extract (for deduplication after alignment).
// The default pattern (8 N) must match your library prep: set ext.args.
process UMITOOLS_EXTRACT {
    tag "${sample_id}"
    label 'process_single'
    conda 'bioconda::umi_tools=1.1.6'
    container 'quay.io/biocontainers/umi_tools:1.1.6--py39hbcbf7aa_0'

    input:
    tuple val(sample_id), path(reads)

    output:
    tuple val(sample_id), path("${sample_id}*.umi_extract.fastq.gz"), emit: reads
    tuple val(sample_id), path("${sample_id}.umi_extract.log"),       emit: log

    script:
    def args = task.ext.args ?: '--bc-pattern=NNNNNNNN'
    """
    set -- ${reads}
    if [ \$# -eq 2 ]; then
        umi_tools extract -I \$1 --read2-in=\$2 \\
            -S ${sample_id}_R1.umi_extract.fastq.gz --read2-out=${sample_id}_R2.umi_extract.fastq.gz \\
            ${args} > ${sample_id}.umi_extract.log
    else
        umi_tools extract -I \$1 -S ${sample_id}.umi_extract.fastq.gz ${args} > ${sample_id}.umi_extract.log
    fi
    """

    stub:
    """
    set -- ${reads}
    if [ \$# -eq 2 ]; then
        touch ${sample_id}_R1.umi_extract.fastq.gz ${sample_id}_R2.umi_extract.fastq.gz
    else
        touch ${sample_id}.umi_extract.fastq.gz
    fi
    touch ${sample_id}.umi_extract.log
    """
}
