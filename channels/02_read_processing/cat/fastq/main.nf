// Join a sample's FASTQ files from several sequencing lanes or runs into one file (two for paired-end).
// Files whose names contain _R2 / _2. are read 2; all others are read 1. Files are joined in name order.
process CAT_FASTQ {
    tag "${sample_id}"
    label 'process_single'
    conda 'conda-forge::coreutils=9.12 conda-forge::gzip=1.15'
    container 'community.wave.seqera.io/library/coreutils_gzip:965403f40c88bebe'

    input:
    tuple val(sample_id), path(reads, stageAs: 'input/*')

    output:
    tuple val(sample_id), path("${sample_id}_R*.merged.fastq.gz"), emit: reads

    script:
    """
    r1=(); r2=()
    for f in \$(ls input/ | sort); do
        case "\$f" in
            *_R2[._]*|*_2.f*) r2+=("input/\$f") ;;
            *) r1+=("input/\$f") ;;
        esac
    done
    # gzip files can be joined by plain cat; plain FASTQ is compressed on the way
    join_reads() { out=\$1; shift; if gzip -t "\$1" 2>/dev/null; then cat "\$@" > \$out; else cat "\$@" | gzip > \$out; fi; }
    join_reads ${sample_id}_R1.merged.fastq.gz "\${r1[@]}"
    if [ \${#r2[@]} -gt 0 ]; then join_reads ${sample_id}_R2.merged.fastq.gz "\${r2[@]}"; fi
    """

    stub:
    """
    touch ${sample_id}_R1.merged.fastq.gz
    if ls input/ | grep -qE '_R2[._]|_2[.]f'; then touch ${sample_id}_R2.merged.fastq.gz; fi
    """
}
