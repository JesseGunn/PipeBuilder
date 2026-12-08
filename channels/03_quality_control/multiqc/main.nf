// Combine QC reports into one MultiQC report.
// Input: a list of report files (e.g. FastQC zips + STAR logs), gathered with .collect.
process MULTIQC {
    label 'process_single'
    conda 'bioconda::multiqc=1.35'
    container 'quay.io/biocontainers/multiqc:1.35--pyhdfd78af_2'

    input:
    path(reports)

    output:
    path("multiqc_report.html"), emit: report
    path("multiqc_data"),        emit: data

    script:
    def args = task.ext.args ?: ''
    """
    multiqc -f ${args} .
    """

    stub:
    """
    mkdir multiqc_data
    touch multiqc_report.html
    """
}
