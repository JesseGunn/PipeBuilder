// Signal matrix over genome-wide bins for many bigWigs (deepTools multiBigwigSummary bins).
// Input: a list of bigWig files (gathered with .collect).
process MULTIBWSUMMARY {
    label 'process_medium'
    conda 'bioconda::deeptools=4.1.0'
    container 'quay.io/biocontainers/deeptools:4.1.0--py313h9a1e870_1'

    input:
    path(bigwigs)

    output:
    path("bw_all.npz"), emit: matrix

    script:
    def args = task.ext.args ?: ''
    """
    multiBigwigSummary bins -b ${bigwigs} -o bw_all.npz -p ${task.cpus} ${args}
    """

    stub:
    """
    touch bw_all.npz
    """
}
