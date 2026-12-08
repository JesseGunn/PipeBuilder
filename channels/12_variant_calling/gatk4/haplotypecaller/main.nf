// Call germline SNPs and indels with GATK HaplotypeCaller (local re-assembly of haplotypes).
// The FASTA, its .fai and its .dict must belong together (SAMtools Faidx, GATK CreateSequenceDictionary).
process GATK4_HAPLOTYPECALLER {
    tag "${sample_id}"
    label 'process_high'
    conda 'bioconda::gatk4=4.6.2.0'
    container 'quay.io/biocontainers/gatk4:4.6.2.0--py310hdfd78af_1'

    input:
    tuple val(sample_id), path(bam), path(bai)
    tuple val(ref_id), path(fasta)
    tuple val(fai_id), path(fai)
    tuple val(dict_id), path(dict)

    output:
    tuple val(sample_id), path("${sample_id}.vcf.gz"),     emit: vcf
    tuple val(sample_id), path("${sample_id}.vcf.gz.tbi"), emit: tbi

    script:
    def args = task.ext.args ?: ''
    def mem = task.memory ? "-Xmx${(task.memory.toMega() * 0.85) as int}m" : ''
    """
    gatk --java-options "${mem}" HaplotypeCaller --reference ${fasta} --input ${bam} \\
        --output ${sample_id}.vcf.gz --native-pair-hmm-threads ${task.cpus} ${args}
    """

    stub:
    """
    touch ${sample_id}.vcf.gz ${sample_id}.vcf.gz.tbi
    """
}
