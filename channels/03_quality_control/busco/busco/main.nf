// Assess genome completeness with BUSCO (v6).
// Set ext.lineage in nextflow.config (e.g. 'bacteria_odb12'); otherwise BUSCO's default automatic lineage selection is used.
process BUSCO {
    tag "${sample_id}"
    label 'process_high'
    conda 'bioconda::busco=6.1.0'
    container 'quay.io/biocontainers/busco:6.1.0--pyhdfd78af_2'

    input:
    tuple val(sample_id), path(assembly)

    output:
    tuple val(sample_id), path("busco_${sample_id}"),                     emit: results
    tuple val(sample_id), path("busco_${sample_id}/short_summary.*.txt"), emit: summary

    script:
    def lineage = task.ext.lineage ? "-l ${task.ext.lineage}" : '--auto-lineage'
    def args = task.ext.args ?: ''
    """
    busco -i ${assembly} -m genome ${lineage} --cpu ${task.cpus} -o busco_${sample_id} ${args}
    """

    stub:
    """
    mkdir busco_${sample_id}
    touch busco_${sample_id}/short_summary.specific.stub.busco_${sample_id}.txt
    touch busco_${sample_id}/short_summary.specific.stub.busco_${sample_id}.json
    """
}
