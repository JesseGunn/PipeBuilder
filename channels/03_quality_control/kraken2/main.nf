// Classify reads by taxonomy with Kraken2 (e.g. to check for contamination). Needs a Kraken2 database folder.
// One FASTQ -> single-end; two -> paired-end (--paired).
process KRAKEN2 {
    tag "${sample_id}"
    label 'process_high'
    conda 'bioconda::kraken2=2.17.2'
    container 'quay.io/biocontainers/kraken2:2.17.2--pl5321h3be2455_0'

    input:
    tuple val(sample_id), path(reads)
    tuple val(db_id), path(db)

    output:
    tuple val(sample_id), path("${sample_id}.kraken2.report.txt"), emit: report

    script:
    def args = task.ext.args ?: ''
    """
    set -- ${reads}
    if [ \$# -eq 2 ]; then paired="--paired"; else paired=""; fi
    kraken2 --db ${db} --threads ${task.cpus} \$paired \\
        --report ${sample_id}.kraken2.report.txt --output /dev/null ${args} ${reads}
    """

    stub:
    """
    touch ${sample_id}.kraken2.report.txt
    """
}
