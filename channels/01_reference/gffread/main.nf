// Convert a GFF3 annotation to GTF with gffread (STAR, featureCounts and VERSE expect GTF).
process GFFREAD {
    tag "${id}"
    label 'process_low'
    conda 'bioconda::gffread=0.12.9'
    container 'quay.io/biocontainers/gffread:0.12.9--hf426362_0'

    input:
    tuple val(id), path(annotation)

    output:
    tuple val(id), path("${id}.gtf"), emit: gtf

    script:
    def args = task.ext.args ?: ''
    """
    gffread ${annotation} -T ${args} -o ${id}.gtf
    """

    stub:
    """
    touch ${id}.gtf
    """
}
