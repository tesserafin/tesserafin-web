#!/usr/bin/env node
/**
 * The films of the comparison, made from two free ones of the Blender Foundation (CC BY 3.0): "Tears of
 * Steel" in 1080p and "Big Buck Bunny" in 2160p. Needs FFmpeg with libx265, libsvtav1, libopus and
 * zscale. Every film is one a household has, and lasts five minutes.
 *
 *     node tests/comparison/media.mts SOURCES FILMS
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, renameSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';

const LENGTH = 300;

const [sources, films] = process.argv.slice(2);
if (!sources || !films) throw new Error('media.mts SOURCES FILMS');

const STEEL = join(sources, 'tears_of_steel_1080p.mov');
const BUNNY = join(sources, 'bbb_sunflower_2160p_30fps_normal.mp4');

/** Spaces part the arguments, so none can have one in it. */
const words = (text: string) => text.trim().split(/\s+/);

function film(
    name: string,
    extension: string,
    source: string,
    sound: number,
    options: string
) {
    const file = join(films, name, `${name}.${extension}`);
    if (existsSync(file)) return;

    console.log(file);
    mkdirSync(dirname(file), { recursive: true });
    const partial = `${file}.part.${process.pid}.${extension}`;
    try {
        execFileSync(
            'ffmpeg',
            [
                ...words('-hide_banner -v error -nostdin -y -i'),
                source,
                ...words(`-map 0:v:0 -map 0:a:${sound} ${options}`),
                ...words(`-t ${LENGTH} -map_metadata -1`),
                partial
            ],
            { stdio: 'inherit' }
        );
        renameSync(partial, file);
    } finally {
        rmSync(partial, { force: true });
    }
}

// "Tears of Steel" is wider than a television, which puts it between two black bands.
const TELEVISION = 'fps=50,pad=1920:1080:0:(oh-ih)/2';

const HDR10 = [
    'setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv',
    'zscale=t=linear:npl=203',
    'format=gbrpf32le',
    'zscale=p=bt2020:t=smpte2084:m=bt2020nc:r=tv',
    'format=yuv420p10le'
].join(',');

const HDR10_SCREEN = [
    'log-level=error:hdr10=1:repeat-headers=1',
    'colorprim=bt2020:transfer=smpte2084:colormatrix=bt2020nc',
    'master-display=G(13250,34500)B(7500,3000)R(34000,16000)WP(15635,16450)L(10000000,1)',
    'max-cll=1000,400'
].join(':');

film(
    'Web Film (2001)',
    'mp4',
    STEEL,
    0,
    `-c:v libx264 -preset medium -b:v 6M -maxrate 9M -bufsize 12M -pix_fmt yuv420p
     -c:a aac -b:a 160k -ac 2 -movflags +faststart`
);
film(
    'Blu-ray Film (2002)',
    'mkv',
    STEEL,
    0,
    `-c:v libx264 -preset medium -b:v 18M -maxrate 25M -bufsize 30M -pix_fmt yuv420p
     -c:a ac3 -b:a 640k -ac 6`
);
film(
    'Small Film (2003)',
    'mkv',
    STEEL,
    0,
    `-c:v libx265 -x265-params log-level=error -preset fast -b:v 3M -pix_fmt yuv420p10le
     -c:a eac3 -b:a 384k -ac 6`
);
film(
    'HDR Film (2004)',
    'mkv',
    BUNNY,
    // The first one is in stereo.
    1,
    `-vf ${HDR10} -c:v libx265 -preset veryfast -b:v 20M
     -color_primaries bt2020 -color_trc smpte2084 -colorspace bt2020nc -x265-params ${HDR10_SCREEN}
     -c:a dca -strict -2 -b:a 1509k -ac 6`
);
film(
    'DVD Film (2005)',
    'mkv',
    STEEL,
    0,
    `-vf ${TELEVISION},scale=720:576,setsar=64/45,interlace -r 25
     -c:v mpeg2video -flags +ildct+ilme -b:v 6M -maxrate 8M -bufsize 1835k -pix_fmt yuv420p
     -c:a ac3 -b:a 448k -ac 6`
);
film(
    'New Film (2006)',
    'mkv',
    STEEL,
    0,
    `-c:v libsvtav1 -preset 8 -b:v 3M -pix_fmt yuv420p10le
     -c:a libopus -b:a 256k -ac 6`
);
film(
    'Television Film (2007)',
    'ts',
    STEEL,
    0,
    `-vf ${TELEVISION},interlace -r 25
     -c:v libx264 -preset medium -flags +ildct+ilme -b:v 10M -maxrate 14M -bufsize 14M -pix_fmt yuv420p
     -c:a mp2 -b:a 256k -ac 2`
);
