#!/usr/bin/env bash
# media.sh SOURCES OUT: the films of the comparison, made from two free ones of the Blender Foundation
# (CC BY 3.0): "Tears of Steel" in 1080p and "Big Buck Bunny" in 2160p. Needs FFmpeg with libx265,
# libsvtav1, libopus and zscale. Every film is one a household has, and lasts five minutes.
set -euo pipefail
steel=$1/tears_of_steel_1080p.mov
bunny=$1/bbb_sunflower_2160p_30fps_normal.mp4
out=$2 length=300

film() { # film NAME EXTENSION ffmpeg-arguments…
    local file="$out/$1/$1.$2"
    shift 2
    [ ! -s "$file" ] || return 0
    mkdir -p "$(dirname "$file")"
    echo "$file"
    ffmpeg -hide_banner -v error -nostdin -y "$@" -t "$length" -map_metadata -1 "$file.part.${file##*.}"
    mv "$file.part.${file##*.}" "$file"
}

six=(-ac 6)
film "Web Film (2001)" mp4 -i "$steel" -map 0:v:0 -map 0:a:0 \
    -c:v libx264 -preset medium -b:v 6M -maxrate 9M -bufsize 12M -pix_fmt yuv420p -c:a aac -b:a 160k -ac 2 -movflags +faststart
film "Blu-ray Film (2002)" mkv -i "$steel" -map 0:v:0 -map 0:a:0 \
    -c:v libx264 -preset medium -b:v 18M -maxrate 25M -bufsize 30M -pix_fmt yuv420p -c:a ac3 -b:a 640k "${six[@]}"
film "Small Film (2003)" mkv -i "$steel" -map 0:v:0 -map 0:a:0 \
    -c:v libx265 -x265-params log-level=error -preset fast -b:v 3M -pix_fmt yuv420p10le -c:a eac3 -b:a 384k "${six[@]}"
film "HDR Film (2004)" mkv -i "$bunny" -map 0:v:0 -map 0:a:1 \
    -vf "setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv,zscale=t=linear:npl=203,format=gbrpf32le,zscale=p=bt2020:t=smpte2084:m=bt2020nc:r=tv,format=yuv420p10le" \
    -c:v libx265 -preset veryfast -b:v 20M -color_primaries bt2020 -color_trc smpte2084 -colorspace bt2020nc \
    -x265-params "log-level=error:hdr10=1:repeat-headers=1:colorprim=bt2020:transfer=smpte2084:colormatrix=bt2020nc:master-display=G(13250,34500)B(7500,3000)R(34000,16000)WP(15635,16450)L(10000000,1):max-cll=1000,400" \
    -c:a dca -strict -2 -b:a 1509k "${six[@]}"
film "DVD Film (2005)" mkv -i "$steel" -map 0:v:0 -map 0:a:0 \
    -vf "fps=50,pad=1920:1080:0:140,scale=720:576,setsar=64/45,interlace" -r 25 \
    -c:v mpeg2video -flags +ildct+ilme -b:v 6M -maxrate 8M -bufsize 1835k -pix_fmt yuv420p -c:a ac3 -b:a 448k "${six[@]}"
film "New Film (2006)" mkv -i "$steel" -map 0:v:0 -map 0:a:0 \
    -c:v libsvtav1 -preset 8 -b:v 3M -pix_fmt yuv420p10le -c:a libopus -b:a 256k "${six[@]}"
film "Television Film (2007)" ts -i "$steel" -map 0:v:0 -map 0:a:0 \
    -vf "fps=50,pad=1920:1080:0:140,interlace" -r 25 \
    -c:v libx264 -preset medium -flags +ildct+ilme -b:v 10M -maxrate 14M -bufsize 14M -pix_fmt yuv420p -c:a mp2 -b:a 256k -ac 2
