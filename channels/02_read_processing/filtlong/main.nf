// Filter long reads by length and quality with Filtlong.
process FILTLONG {
    tag "${sample_id}"
    label 'process_single'
    conda 'bioconda::filtlong=0.3.1'
    container 'quay.io/biocontainers/filtlong:0.3.1--h077b44d_0'

    input:
    tuple val(sample_id), path(long_reads)

    output:
    tuple val(sample_id), path("${sample_id}.filtered.fastq.gz"), emit: reads

    script:
    def args = task.ext.args ?: '--min_length 1000 --keep_percent 90'
    """
    filtlong ${args} ${long_reads} | gzip > ${sample_id}.filtered.fastq.gz
    """

    stub:
    """
    touch ${sample_id}.filtered.fastq.gz
    """
}
