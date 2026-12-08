// Build a STAR genome index from a genome FASTA and a GTF.
// STAR needs the index folder to exist before it starts.
process STAR_INDEX {
    tag "${genome_id}"
    label 'process_high'
    conda 'bioconda::star=2.7.11b'
    container 'quay.io/biocontainers/star:2.7.11b--h5ca1c30_8'

    input:
    tuple val(genome_id), path(genome)
    tuple val(gtf_id), path(annotation)

    output:
    tuple val(genome_id), path("star_index"), emit: index

    script:
    def args = task.ext.args ?: ''
    """
    mkdir -p star_index
    STAR --runMode genomeGenerate \\
        --runThreadN ${task.cpus} \\
        --genomeDir star_index \\
        --genomeFastaFiles ${genome} \\
        --sjdbGTFfile ${annotation} \\
        ${args}
    """

    stub:
    """
    mkdir -p star_index
    touch star_index/Genome star_index/SA star_index/SAindex
    """
}
