# The comparison

The same films, on the same machine, in the web client of each server: how long a
viewer waits, what it costs the processor, and what does not play. It is published
as it comes out, also where another server is better.

```bash
node tests/comparison/media.mts SOURCES FILMS # once: seven films from two free ones
node tests/comparison/compare.mts --media FILMS --out RESULTS \
    --device /dev/dri/renderD128 --hardware vaapi \
    --tesserafin ghcr.io/tesserafin/server:VERSION --jellyfin jellyfin/jellyfin:VERSION
```

It needs Docker, the browser of Playwright and nothing else to do for the machine.
`RESULTS/results.json` has every run, with the arguments of FFmpeg; the log of each
server and a picture of each failure are beside it.

## What is measured

| Measure | From | To |
|---|---|---|
| Start | the press on Play, on the page of the film | the second picture the browser shows |
| Jump | the press on the time line, at 50 %, 20 % and 80 % | the second picture from there |
| Processor | the press on Play | 30 seconds later: seconds of processor the container has used |
| Failure | | no picture after 30 seconds, or no sound |

Each film starts at its beginning: what the server remembers of it is removed before.
The two servers take turns, and not always in the same order. The first film each one
plays does not count: its client measures the network then.

## The settings

Each server has the settings it has after its setup. There is one exception: Jellyfin
leaves the graphics card off until its owner chooses it, so `--hardware` chooses it,
with every format and the conversion of HDR, then starts it again: it looks at what the
card can do when it starts. Without `--hardware` it stays off.

## The films

| Film | Picture | Sound | File |
|---|---|---|---|
| Web Film | H.264, 1080p | AAC, stereo | MP4 |
| Blu-ray Film | H.264, 1080p, 18 Mbit/s | Dolby Digital 5.1 | Matroska |
| Small Film | HEVC 10 bits, 1080p | Dolby Digital Plus 5.1 | Matroska |
| HDR Film | HEVC 10 bits, 2160p, HDR10 | DTS 5.1 | Matroska |
| DVD Film | MPEG-2, 576i | Dolby Digital 5.1 | Matroska |
| New Film | AV1 10 bits, 1080p | Opus 5.1 | Matroska |
| Television Film | H.264, 1080i | MP2, stereo | MPEG-TS |

They are made from "Tears of Steel" and "Big Buck Bunny", © Blender Foundation,
CC BY 3.0: `tears_of_steel_1080p.mov` and `bbb_sunflower_2160p_30fps_normal.mp4`, from
download.blender.org, go in `SOURCES`.

## What it does not say

- One browser, on the machine of the server, with a screen of 1920 by 1080: no network, no
  television, no phone.
- Films of five minutes. A long film can take longer to jump into.
- Not how good the picture is after a conversion, nor that both servers convert to the same
  thing. Tesserafin makes a 4K film as large as the screen, Jellyfin leaves it in 4K: less
  work for the first one. The arguments of FFmpeg in `results.json` tell.
- Plex is missing: its server wants an account.
