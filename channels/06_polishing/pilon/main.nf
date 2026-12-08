// Polish an assembly with Pilon using sorted, indexed short-read alignments.
// The .bai is staged next to the BAM, where Pilon looks for it.
process PILON {
    tag "${sample_id}"
    label 'process_high'
    conda 'bioconda::pilon=1.24'
    container 'quay.io/biocontainers/pilon:1.24--hdfd78af_0'

    input:
    tuple val(sample_id), path(assembly)
    tuple val(bam_id), path(bam), path(bai)

    output:
    tuple val(sample_id), path("${sample_id}.pilon.fasta"),   emit: assembly
    tuple val(sample_id), path("${sample_id}.pilon.changes"), emit: changes

    script:
    def memory = task.memory ? "-Xmx${task.memory.toGiga()}g" : ''
    def args = task.ext.args ?: ''
    """
    pilon ${memory} --genome ${assembly} --frags ${bam} --output ${sample_id}.pilon --changes ${args}
    """

    stub:
    """
    touch ${sample_id}.pilon.fasta
    touch ${sample_id}.pilon.changes
    """
}
