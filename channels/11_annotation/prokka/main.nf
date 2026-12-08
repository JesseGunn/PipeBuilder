// Annotate a prokaryotic genome with Prokka.
// All output files go to prokka_<sample>/ (.gff .gbk .faa .ffn .fna .tsv .txt ...).
process PROKKA {
    tag "${sample_id}"
    label 'process_medium'
    conda 'bioconda::prokka=1.15.6'
    container 'quay.io/biocontainers/prokka:1.15.6--pl5321hdfd78af_0'

    input:
    tuple val(sample_id), path(assembly)

    output:
    tuple val(sample_id), path("prokka_${sample_id}/${sample_id}.gff"), emit: gff
    tuple val(sample_id), path("prokka_${sample_id}/${sample_id}.gbk"), emit: gbk
    tuple val(sample_id), path("prokka_${sample_id}/${sample_id}.faa"), emit: faa

    script:
    def args = task.ext.args ?: ''
    """
    prokka --cpus ${task.cpus} --outdir prokka_${sample_id} --prefix ${sample_id} ${args} ${assembly}
    """

    stub:
    """
    mkdir prokka_${sample_id}
    touch prokka_${sample_id}/${sample_id}.gff
    touch prokka_${sample_id}/${sample_id}.gbk
    touch prokka_${sample_id}/${sample_id}.faa
    """
}
