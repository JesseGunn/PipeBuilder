// Reformat or filter a text file (BED, GTF, tables) with an awk program. The default program copies the file.
process GAWK {
    tag "${id}"
    label 'process_single'
    conda 'conda-forge::gawk=5.4.1'
    container 'community.wave.seqera.io/library/gawk:5.4.1--8dd22ef9018762ae'

    input:
    tuple val(id), path(input)

    output:
    tuple val(id), path("${id}.${task.ext.suffix ?: 'txt'}"), emit: output

    script:
    def args = task.ext.args ?: ''
    def program = task.ext.program ?: '{ print }'
    def suffix = task.ext.suffix ?: 'txt'
    """
    awk ${args} '${program}' ${input} > ${id}.${suffix}
    """

    stub:
    def suffix = task.ext.suffix ?: 'txt'
    """
    touch ${id}.${suffix}
    """
}
