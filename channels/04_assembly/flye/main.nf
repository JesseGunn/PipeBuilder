// Assemble long reads into contigs with Flye.
// Set ext.read_type in nextflow.config to match your data (default --nano-hq).
process FLYE {
    tag "${sample_id}"
    label 'process_high'
    conda 'bioconda::flye=2.9.7'
    container 'quay.io/biocontainers/flye:2.9.7--py313h7fbb527_0'

    input:
    tuple val(sample_id), path(reads)

    output:
    tuple val(sample_id), path("${sample_id}.assembly.fasta"),     emit: assembly
    tuple val(sample_id), path("${sample_id}.assembly_graph.gfa"), emit: graph
    tuple val(sample_id), path("${sample_id}.assembly_info.txt"),  emit: info

    script:
    def read_type = task.ext.read_type ?: '--nano-hq'
    def args = task.ext.args ?: ''
    """
    flye ${read_type} ${reads} --out-dir flye_out --threads ${task.cpus} ${args}
    mv flye_out/assembly.fasta       ${sample_id}.assembly.fasta
    mv flye_out/assembly_graph.gfa   ${sample_id}.assembly_graph.gfa
    mv flye_out/assembly_info.txt    ${sample_id}.assembly_info.txt
    """

    stub:
    """
    touch ${sample_id}.assembly.fasta
    touch ${sample_id}.assembly_graph.gfa
    touch ${sample_id}.assembly_info.txt
    """
}
