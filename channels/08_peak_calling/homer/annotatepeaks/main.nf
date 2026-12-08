// Annotate peaks with the nearest gene/feature (HOMER annotatePeaks.pl, writes to stdout).
// The genome is given as a FASTA file rather than an installed HOMER genome.
process HOMER_ANNOTATEPEAKS {
    tag "${peaks_id}"
    label 'process_low'
    conda 'bioconda::homer=5.1'
    container 'quay.io/biocontainers/homer:5.1--pl5321hc52dbad_1'

    input:
    tuple val(peaks_id), path(peaks)
    tuple val(genome_id), path(genome)
    tuple val(gtf_id), path(annotation)

    output:
    tuple val(peaks_id), path("${peaks_id}_annotated.txt"), emit: annotated

    script:
    def args = task.ext.args ?: ''
    """
    annotatePeaks.pl ${peaks} ${genome} -gtf ${annotation} ${args} > ${peaks_id}_annotated.txt
    """

    stub:
    """
    touch ${peaks_id}_annotated.txt
    """
}
