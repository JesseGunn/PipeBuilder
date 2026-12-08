// Remove regions overlapping an exclusion set (e.g. the ENCODE blacklist): bedtools intersect -v.
process BEDTOOLS_REMOVE {
    tag "${regions_id}"
    label 'process_single'
    conda 'bioconda::bedtools=2.31.1'
    container 'quay.io/biocontainers/bedtools:2.31.1--hf5e1c6e_2'

    input:
    tuple val(regions_id), path(regions)
    tuple val(exclude_id), path(exclude)

    output:
    tuple val(regions_id), path("${regions_id}_filtered.bed"), emit: bed

    script:
    def args = task.ext.args ?: ''
    """
    bedtools intersect -v ${args} -a ${regions} -b ${exclude} > ${regions_id}_filtered.bed
    """

    stub:
    """
    touch ${regions_id}_filtered.bed
    """
}
