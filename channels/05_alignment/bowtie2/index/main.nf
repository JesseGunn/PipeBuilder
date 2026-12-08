// Build a Bowtie2 index. The index files share the prefix "index" inside bowtie2_index/.
process BOWTIE2_INDEX {
    tag "${id}"
    label 'process_high'
    conda 'bioconda::bowtie2=2.5.5'
    container 'quay.io/biocontainers/bowtie2:2.5.5--ha27dd3b_0'

    input:
    tuple val(id), path(reference)

    output:
    tuple val(id), path("bowtie2_index"), emit: index

    script:
    def args = task.ext.args ?: ''
    """
    mkdir bowtie2_index
    bowtie2-build --threads ${task.cpus} ${args} ${reference} bowtie2_index/index
    """

    stub:
    """
    mkdir bowtie2_index
    touch bowtie2_index/index.1.bt2
    """
}
