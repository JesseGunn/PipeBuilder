// Convert a bedGraph to a bigWig track with UCSC bedGraphToBigWig (sorting it first).
// Chromosome sizes can be a .fai from SAMtools Faidx: only its first two columns are used.
process UCSC_BEDGRAPHTOBIGWIG {
    tag "${id}"
    label 'process_single'
    conda 'bioconda::ucsc-bedgraphtobigwig=502'
    container 'quay.io/biocontainers/ucsc-bedgraphtobigwig:502--ha7d8dd5_0-amd64'

    input:
    tuple val(id), path(bedgraph)
    tuple val(sizes_id), path(sizes)

    output:
    tuple val(id), path("${id}.bw"), emit: bigwig

    script:
    def args = task.ext.args ?: ''
    """
    cut -f1,2 ${sizes} > chrom.sizes
    LC_ALL=C sort -k1,1 -k2,2n ${bedgraph} > sorted.bedGraph
    bedGraphToBigWig ${args} sorted.bedGraph chrom.sizes ${id}.bw
    """

    stub:
    """
    touch ${id}.bw
    """
}
