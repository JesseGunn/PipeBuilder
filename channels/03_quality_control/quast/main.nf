// Compare an assembly to a reference genome with QUAST.
process QUAST {
    tag "${sample_id}"
    label 'process_medium'
    conda 'bioconda::quast=5.3.0'
    container 'quay.io/biocontainers/quast:5.3.0--py39pl5321heaaa4ec_0'

    input:
    tuple val(sample_id), path(assembly)
    tuple val(ref_id), path(reference)

    output:
    tuple val(sample_id), path("quast_${sample_id}_${assembly.baseName}"), emit: report

    script:
    def args = task.ext.args ?: ''
    """
    quast.py -t ${task.cpus} -r ${reference} -o quast_${sample_id}_${assembly.baseName} ${args} ${assembly}
    """

    stub:
    """
    mkdir quast_${sample_id}_${assembly.baseName}
    touch quast_${sample_id}_${assembly.baseName}/report.txt
    """
}
