// Known and de novo motif enrichment in peaks (HOMER findMotifsGenome.pl, default -size 200).
// HOMER writes preparsed background files; they go in the task's own (writable) folder.
process HOMER_FINDMOTIFSGENOME {
    tag "${peaks_id}"
    label 'process_high'
    conda 'bioconda::homer=5.1'
    container 'quay.io/biocontainers/homer:5.1--pl5321hc52dbad_1'

    input:
    tuple val(peaks_id), path(peaks)
    tuple val(genome_id), path(genome)

    output:
    tuple val(peaks_id), path("${peaks_id}_motifs"), emit: motifs

    script:
    def args = task.ext.args ?: ''
    """
    mkdir -p preparsed
    findMotifsGenome.pl ${peaks} ${genome} ${peaks_id}_motifs -size 200 -p ${task.cpus} -preparsedDir preparsed ${args}
    """

    stub:
    """
    mkdir ${peaks_id}_motifs
    touch ${peaks_id}_motifs/homerResults.html ${peaks_id}_motifs/knownResults.txt
    """
}
