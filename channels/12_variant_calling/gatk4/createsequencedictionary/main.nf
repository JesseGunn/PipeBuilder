// Make the sequence dictionary (.dict) GATK and Picard need for a reference FASTA.
process GATK4_CREATESEQUENCEDICTIONARY {
    tag "${id}"
    label 'process_single'
    conda 'bioconda::gatk4=4.6.2.0'
    container 'quay.io/biocontainers/gatk4:4.6.2.0--py310hdfd78af_1'

    input:
    tuple val(id), path(fasta)

    output:
    tuple val(id), path("${fasta.baseName}.dict"), emit: dict

    script:
    def args = task.ext.args ?: ''
    def mem = task.memory ? "-Xmx${(task.memory.toMega() * 0.85) as int}m" : ''
    """
    gatk --java-options "${mem}" CreateSequenceDictionary --REFERENCE ${fasta} --OUTPUT ${fasta.baseName}.dict ${args}
    """

    stub:
    """
    touch ${fasta.baseName}.dict
    """
}
