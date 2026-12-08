// Download a genome from NCBI with the datasets CLI (conda-forge package).
// The unzipped package keeps the genome at ncbi_dataset/data/<accession>/<accession>_<name>_genomic.fna
process NCBI_DATASETS {
    tag "${accession}"
    label 'process_low'
    conda 'conda-forge::ncbi-datasets-cli=18.41.1 conda-forge::unzip=6.0'
    container 'community.wave.seqera.io/library/ncbi-datasets-cli_unzip:3b6e5c6300341963'

    input:
    val accession

    output:
    tuple val(accession), path("${accession}/ncbi_dataset/data/${accession}/*_genomic.fna"), emit: genome

    script:
    def args = task.ext.args ?: ''
    """
    datasets download genome accession ${accession} --filename ${accession}.zip ${args}
    unzip -q ${accession}.zip -d ${accession}
    """

    stub:
    """
    mkdir -p ${accession}/ncbi_dataset/data/${accession}
    touch ${accession}/ncbi_dataset/data/${accession}/${accession}_stub_genomic.fna
    """
}
