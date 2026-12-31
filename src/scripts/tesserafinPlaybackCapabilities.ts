/**
 * What this browser can play, for `POST /Playback/Sessions`: every capability comes from asking the
 * browser (`canPlayType`, `MediaSource`, a canvas) and from the family it belongs to.
 *
 * Two types of the SDK sound the same. `PlaybackDecisionClientCapabilities` (`Decode` and
 * `OutputProfiles`) is the one built here. `ClientCapabilitiesDto` is about a session: its remote
 * control commands and its media types.
 *
 * What cannot be known is not claimed:
 *   - `MaxLevel`, `MaxBitDepth`, `MaxResolution` and `MaxBitrate` stay out of a codec: no limit is
 *     known, which is how the server reads it.
 *   - `Profiles` and `VideoRangeTypes` are required by the server, though the generated type says
 *     optional: a request without them is answered 400. `Profiles` holds what the browser answered
 *     `probably` to (`./videoCodecProfiles.ts`); an empty list means that no restriction is known.
 *     `VideoRangeTypes` is `SDR`: HDR would need a real detection.
 *   - An output profile has no bitrate and no number of channels: what a request limits goes in its
 *     constraints.
 */

import { detectBrowser } from './browser';
import { deriveCodecProfiles } from './videoCodecProfiles';

import type {
    PlaybackDecisionAudioCodecCapability as AudioCodecCapability,
    PlaybackDecisionClientCapabilities as PlaybackClientCapabilities,
    PlaybackDecisionDecodeCapabilities as DecodeCapabilities,
    PlaybackDecisionDecodeProfile as DecodeProfile,
    PlaybackDecisionPlaybackConstraints as PlaybackConstraints,
    PlaybackDecisionPlaybackOutputProfile as PlaybackOutputProfile,
    PlaybackDecisionResolution as Resolution,
    PlaybackDecisionSubtitleCapability as SubtitleCapability,
    PlaybackDecisionVideoCodecCapability as VideoCodecCapability
} from 'lib/tesserafin-sdk';
import {
    PlaybackDecisionMediaKind as MediaKind,
    PlaybackDecisionStreamingProtocol as StreamingProtocol,
    PlaybackDecisionSubtitleDeliveryMethod as SubtitleDeliveryMethod,
    PlaybackDecisionSubtitlePlaybackMode as SubtitlePlaybackMode
} from 'lib/tesserafin-sdk';

/** The subset of `detectBrowser()`'s (untyped, plain-JS) return value this module reads. Declared
 * locally rather than trusting inference from `./browser.js` (`allowJs`, not `checkJs`) because
 * that file assigns most flags via dynamic bracket notation (`browser[matched.browser] = true`),
 * which TS can't track back into a precise return type - `./browser.d.ts` itself only declares a
 * partial shape for the same reason (confirmed against the runtime source: `chrome`/`android`/
 * `opera`/`windows` are all real fields at runtime but missing from that declaration file). */
export interface BrowserSignals {
    chrome?: boolean;
    safari?: boolean;
    firefox?: boolean;
    edgeChromium?: boolean;
    /** Edge before Chromium. Only `videoCodecProfiles.ts` reads it, to refuse High 10. */
    edge?: boolean;
    opera?: boolean;
    osx?: boolean;
    windows?: boolean;
    iOS?: boolean;
    iOSVersion?: number;
    android?: boolean;
    mobile?: boolean;
    vidaa?: boolean;
    xboxOne?: boolean;
    ps4?: boolean;
    /** Consoles included. */
    tv?: boolean;
    versionMajor?: number;
}

/** Mirrors the one method of `HTMLMediaElement` every detection primitive below actually needs,
 * so tests can inject a fake instead of depending on jsdom's (non-)implementation of codec
 * support. */
export type MediaTypeProbe = Pick<HTMLMediaElement, 'canPlayType'>;

/** Every field is optional and defaults to a real browser probe - production call sites can invoke
 * `buildClientCapabilities()` with no arguments; tests inject exactly the signals they want to
 * pin down. */
export interface PlaybackCapabilityInputs {
    /** Defaults to a real `<video>` element. */
    videoProbe?: MediaTypeProbe;
    /** Defaults to a real `<audio>` element. */
    audioProbe?: MediaTypeProbe;
    /** Defaults to `detectBrowser()` against the live `navigator.userAgent`. */
    browser?: BrowserSignals;
    /** Defaults to `document.createElement('video').textTracks != null`. */
    supportsTextTracks?: boolean;
    /** Defaults to `document.createElement('canvas').getContext('2d') != null`. */
    supportsCanvas2D?: boolean;
    /** Defaults to `window.MediaSource != null`. */
    supportsMediaSourceExtensions?: boolean;
    /** Defaults to `false`, matching `userSettings`'s default for PGS subtitle rendering - this
     * module has no storage dependency, so the caller opts in explicitly instead. */
    enablePgsSubtitles?: boolean;
}

interface ResolvedInputs {
    videoProbe: MediaTypeProbe;
    audioProbe: MediaTypeProbe;
    browser: BrowserSignals;
    supportsTextTracks: boolean;
    supportsCanvas2D: boolean;
    supportsMediaSourceExtensions: boolean;
    enablePgsSubtitles: boolean;
}

function resolveInputs(inputs: PlaybackCapabilityInputs): ResolvedInputs {
    return {
        videoProbe: inputs.videoProbe ?? document.createElement('video'),
        audioProbe: inputs.audioProbe ?? document.createElement('audio'),
        browser:
            inputs.browser ?? (detectBrowser() as unknown as BrowserSignals),
        supportsTextTracks:
            inputs.supportsTextTracks ??
            document.createElement('video').textTracks != null,
        supportsCanvas2D:
            inputs.supportsCanvas2D ??
            document.createElement('canvas').getContext('2d') != null,
        supportsMediaSourceExtensions:
            inputs.supportsMediaSourceExtensions ??
            (typeof window !== 'undefined' && window.MediaSource != null),
        enablePgsSubtitles: inputs.enablePgsSubtitles ?? false
    };
}

// ---------------------------------------------------------------------------------------------
// What the browser answers.
// ---------------------------------------------------------------------------------------------

function playable(probe: MediaTypeProbe, type: string): boolean {
    return !!probe.canPlayType(type).replace(/no/, '');
}

function canPlayH264(videoProbe: MediaTypeProbe): boolean {
    return playable(videoProbe, 'video/mp4; codecs="avc1.42E01E, mp4a.40.2"');
}

function canPlayHevc(
    videoProbe: MediaTypeProbe,
    browser: BrowserSignals
): boolean {
    if (browser.xboxOne) {
        return true;
    }

    if (browser.ps4) {
        return false;
    }

    return (
        playable(videoProbe, 'video/mp4; codecs="hvc1.1.L120"') ||
        playable(videoProbe, 'video/mp4; codecs="hev1.1.L120"') ||
        playable(videoProbe, 'video/mp4; codecs="hvc1.1.0.L120"') ||
        playable(videoProbe, 'video/mp4; codecs="hev1.1.0.L120"')
    );
}

function canPlayAv1(
    videoProbe: MediaTypeProbe,
    browser: BrowserSignals
): boolean {
    if (browser.xboxOne) {
        return false;
    }

    return (
        playable(videoProbe, 'video/mp4; codecs="av01.0.15M.08"') &&
        playable(videoProbe, 'video/mp4; codecs="av01.0.15M.10"')
    );
}

function canPlayVp8(videoProbe: MediaTypeProbe): boolean {
    return playable(videoProbe, 'video/webm; codecs="vp8"');
}

function canPlayVp9(videoProbe: MediaTypeProbe): boolean {
    return playable(videoProbe, 'video/webm; codecs="vp9"');
}

function canPlayNativeHls(videoProbe: MediaTypeProbe): boolean {
    return (
        playable(videoProbe, 'application/x-mpegURL') ||
        playable(videoProbe, 'application/vnd.apple.mpegURL')
    );
}

function canPlayHls(
    videoProbe: MediaTypeProbe,
    supportsMediaSourceExtensions: boolean
): boolean {
    return canPlayNativeHls(videoProbe) || supportsMediaSourceExtensions;
}

function supportsAc3(
    videoProbe: MediaTypeProbe,
    browser: BrowserSignals
): boolean {
    if (browser.iOS && (browser.iOSVersion ?? 0) < 11) {
        return false;
    }

    return playable(videoProbe, 'audio/mp4; codecs="ac-3"');
}

function supportsEac3(
    videoProbe: MediaTypeProbe,
    browser: BrowserSignals
): boolean {
    if (browser.iOS && (browser.iOSVersion ?? 0) < 11) {
        return false;
    }

    return playable(videoProbe, 'audio/mp4; codecs="ec-3"');
}

function canPlayDts(videoProbe: MediaTypeProbe): boolean {
    return (
        playable(videoProbe, 'video/mp4; codecs="dts-"') ||
        playable(videoProbe, 'video/mp4; codecs="dts+"')
    );
}

/** What a browser calls a format whose name is not the one of its type. No browser knows `audio/opus`. */
const AUDIO_TYPES: Partial<Record<string, string>> = {
    oga: 'audio/ogg',
    opus: 'audio/ogg; codecs="opus"',
    webma: 'audio/webm'
};

/** `format` is a codec or a container (`'aac'`, `'opus'`, ...). `alac` also goes by the browsers of
 * Apple, which play it. No browser plays `mp2`. */
function canPlayAudioFormat(
    audioProbe: MediaTypeProbe,
    format: string,
    browser: BrowserSignals
): boolean {
    if (format === 'alac') {
        if (browser.iOS || (browser.osx && browser.safari)) {
            return true;
        }
    }

    return playable(audioProbe, AUDIO_TYPES[format] ?? `audio/${format}`);
}

function canPlayMkv(
    videoProbe: MediaTypeProbe,
    browser: BrowserSignals
): boolean {
    if (browser.vidaa) {
        return false;
    }

    // Before that version, Firefox can load a whole MKV file before it starts it.
    if (browser.firefox && (browser.versionMajor ?? 0) < 160) {
        return false;
    }

    if (
        playable(videoProbe, 'video/x-matroska') ||
        playable(videoProbe, 'video/mkv')
    ) {
        return true;
    }

    return !!(browser.edgeChromium && browser.windows);
}

// ---------------------------------------------------------------------------------------------
// DecodeCapabilities
// ---------------------------------------------------------------------------------------------

/** `Profiles`/`VideoRangeTypes` are emitted on EVERY entry because the server record requires them
 * structurally (see the file-level doc comment's "REQUIRED ON THE WIRE vs UNEXPRESSED RESTRICTION"
 * section for why that is a separate claim from what the values mean).
 *
 * ISSUE #29, `Profiles` HALF: `Profiles` is no longer the hardcoded `[]` - it now carries whatever
 * `videoCodecProfiles.ts` could PROVE from the browser's own `canPlayType` answers, and still `[]`
 * when it could prove nothing. `VideoRangeTypes` is deliberately untouched and stays `['SDR']`:
 * that is the other half of issue #29 and needs display-chain detection this change does not do.
 *
 * `codec` is the caller's normalized name and doubles as the profile table's key - the two must not
 * drift, which is why the table is keyed on the exact same `'h264'`/`'hevc'`/`'av1'` strings passed
 * in below rather than on a parallel enum. */
function videoCodecCapability(
    codec: string,
    resolved: ResolvedInputs
): VideoCodecCapability {
    return {
        Codec: codec,
        Profiles: deriveCodecProfiles(
            codec,
            (type) => resolved.videoProbe.canPlayType(type),
            resolved.browser
        ),
        VideoRangeTypes: ['SDR']
    };
}

function audioCodecCapability(codec: string): AudioCodecCapability {
    return { Codec: codec };
}

function decodeProfile(
    type: (typeof MediaKind)[keyof typeof MediaKind],
    containers: string[],
    videoCodecs: string[],
    audioCodecs: string[]
): DecodeProfile {
    return {
        Type: type,
        Containers: containers,
        VideoCodecs: videoCodecs,
        AudioCodecs: audioCodecs
    };
}

/** All the raw yes/no codec probes `buildDecodeCapabilities` derives everything else from -
 * factored out so each of the functions below stays under the linter's cognitive-complexity
 * budget instead of one large function accumulating every branch. */
interface CodecFlags {
    hasH264: boolean;
    hasHevc: boolean;
    hasAv1: boolean;
    hasVp8: boolean;
    hasVp9: boolean;
    hasAc3: boolean;
    hasEac3: boolean;
    hasDts: boolean;
    hasAac: boolean;
    hasMp3: boolean;
    hasOpus: boolean;
    hasFlac: boolean;
    hasAlac: boolean;
}

function detectCodecFlags(resolved: ResolvedInputs): CodecFlags {
    const { videoProbe, audioProbe, browser } = resolved;
    const hasAc3 = supportsAc3(videoProbe, browser);
    return {
        hasH264: canPlayH264(videoProbe),
        hasHevc: canPlayHevc(videoProbe, browser),
        hasAv1: canPlayAv1(videoProbe, browser),
        hasVp8: canPlayVp8(videoProbe),
        hasVp9: canPlayVp9(videoProbe),
        hasAc3,
        // EAC3 is only ever declared alongside AC3.
        hasEac3: hasAc3 && supportsEac3(videoProbe, browser),
        hasDts: canPlayDts(videoProbe),
        hasAac: canPlayAudioFormat(audioProbe, 'aac', browser),
        hasMp3: canPlayAudioFormat(audioProbe, 'mp3', browser),
        // With a video, not in an Ogg file: Safari has played the first for longer.
        hasOpus: playable(videoProbe, 'audio/mp4; codecs="opus"'),
        hasFlac: canPlayAudioFormat(audioProbe, 'flac', browser),
        hasAlac: canPlayAudioFormat(audioProbe, 'alac', browser)
    };
}

// Container-agnostic codec capability - the domain's DecodeCapabilities.VideoCodecs/AudioCodecs
// describe per-codec decode limits regardless of container (see the generated model's own doc
// comment), distinct from the direct-play container combinations built below.
function buildVideoCodecList(
    flags: CodecFlags,
    resolved: ResolvedInputs
): VideoCodecCapability[] {
    const codecs: VideoCodecCapability[] = [];
    if (flags.hasH264) codecs.push(videoCodecCapability('h264', resolved));
    if (flags.hasHevc) codecs.push(videoCodecCapability('hevc', resolved));
    if (flags.hasAv1) codecs.push(videoCodecCapability('av1', resolved));
    // vp8/vp9 are absent from the profile table on purpose (see videoCodecProfiles.ts), so these
    // two always come out with `Profiles: []` - unchanged, unrestricted, unclaimed.
    if (flags.hasVp8) codecs.push(videoCodecCapability('vp8', resolved));
    if (flags.hasVp9) codecs.push(videoCodecCapability('vp9', resolved));
    return codecs;
}

function buildAudioCodecList(flags: CodecFlags): AudioCodecCapability[] {
    const codecs: AudioCodecCapability[] = [];
    if (flags.hasAac) codecs.push(audioCodecCapability('aac'));
    if (flags.hasMp3) codecs.push(audioCodecCapability('mp3'));
    if (flags.hasAc3) codecs.push(audioCodecCapability('ac3'));
    if (flags.hasEac3) codecs.push(audioCodecCapability('eac3'));
    if (flags.hasDts) codecs.push(audioCodecCapability('dca'));
    if (flags.hasOpus) codecs.push(audioCodecCapability('opus'));
    if (flags.hasFlac) codecs.push(audioCodecCapability('flac'));
    if (flags.hasAlac) codecs.push(audioCodecCapability('alac'));
    return codecs;
}

function buildWebmVideoCodecs(
    flags: CodecFlags,
    { browser, videoProbe }: ResolvedInputs
): string[] {
    const codecs: string[] = [];
    if (flags.hasVp8) codecs.push('vp8');
    if (
        flags.hasVp9 &&
        (!browser.safari ||
            ((browser.versionMajor ?? 0) >= 15 &&
                (browser.versionMajor ?? 0) < 17))
    ) {
        codecs.push('vp9');
    }
    if (
        flags.hasAv1 &&
        playable(videoProbe, 'video/webm; codecs="av01.0.15M.08"')
    ) {
        codecs.push('av1');
    }
    return codecs;
}

function buildMp4VideoCodecs(
    flags: CodecFlags,
    browser: BrowserSignals
): string[] {
    const codecs: string[] = [];
    if (flags.hasH264) codecs.push('h264');
    if (flags.hasHevc) codecs.push('hevc');
    if (flags.hasVp9 && !browser.iOS && !(browser.firefox && browser.osx)) {
        codecs.push('vp9');
    }
    if (flags.hasAv1) codecs.push('av1');
    return codecs;
}

/** Video-container direct-play entries (webm/mp4,m4v/mkv/mov). `videoAudioCodecs` reuses the same
 * flat audio-codec capability set computed by `buildAudioCodecList`. */
function buildVideoDirectPlayProfiles(
    flags: CodecFlags,
    resolved: ResolvedInputs,
    videoAudioCodecs: string[]
): DecodeProfile[] {
    const { videoProbe, browser } = resolved;
    const webmVideoCodecs = buildWebmVideoCodecs(flags, resolved);
    const mp4VideoCodecs = buildMp4VideoCodecs(flags, browser);
    const profiles: DecodeProfile[] = [];

    if (webmVideoCodecs.length) {
        profiles.push(
            decodeProfile(MediaKind.Video, ['webm'], webmVideoCodecs, [
                'vorbis',
                ...(playable(videoProbe, 'video/webm; codecs="opus"')
                    ? ['opus']
                    : [])
            ])
        );
    }

    if (mp4VideoCodecs.length) {
        profiles.push(
            decodeProfile(
                MediaKind.Video,
                ['mp4', 'm4v'],
                mp4VideoCodecs,
                videoAudioCodecs
            )
        );
    }

    if (canPlayMkv(videoProbe, browser) && mp4VideoCodecs.length) {
        profiles.push(
            decodeProfile(
                MediaKind.Video,
                ['mkv'],
                mp4VideoCodecs,
                videoAudioCodecs
            )
        );
    }

    // `mov` cannot be asked for: it goes by the family of the browser, with H.264.
    if (browser.safari || browser.chrome || browser.edgeChromium) {
        profiles.push(
            decodeProfile(MediaKind.Video, ['mov'], ['h264'], videoAudioCodecs)
        );
    }

    return profiles;
}

const AUDIO_DIRECT_PLAY_FORMATS = [
    'opus',
    'mp3',
    'aac',
    'flac',
    'alac',
    'webma',
    'wma',
    'wav',
    'ogg',
    'oga'
];

function buildAudioDirectPlayProfiles(
    resolved: ResolvedInputs
): DecodeProfile[] {
    const { audioProbe, browser } = resolved;
    const profiles: DecodeProfile[] = [];
    for (const format of AUDIO_DIRECT_PLAY_FORMATS) {
        if (canPlayAudioFormat(audioProbe, format, browser)) {
            // Empty AudioCodecs = wildcard (matches any codec in this container).
            profiles.push(decodeProfile(MediaKind.Audio, [format], [], []));
        }
    }
    return profiles;
}

function buildSubtitleDelivery(resolved: ResolvedInputs): SubtitleCapability[] {
    const subtitleDelivery: SubtitleCapability[] = [];
    if (resolved.supportsTextTracks) {
        subtitleDelivery.push({
            Format: 'vtt',
            Method: SubtitleDeliveryMethod.External
        });
    }
    // ass/ssa are rendered client-side independent of native <track> support, so these are
    // unconditional here rather than gated on supportsTextTracks.
    subtitleDelivery.push({
        Format: 'ass',
        Method: SubtitleDeliveryMethod.External
    });
    subtitleDelivery.push({
        Format: 'ssa',
        Method: SubtitleDeliveryMethod.External
    });
    if (resolved.supportsCanvas2D && resolved.enablePgsSubtitles) {
        subtitleDelivery.push({
            Format: 'pgssub',
            Method: SubtitleDeliveryMethod.External
        });
    }
    return subtitleDelivery;
}

/** What this browser reads as it is. */
export function buildDecodeCapabilities(
    inputs: PlaybackCapabilityInputs = {}
): DecodeCapabilities {
    const resolved = resolveInputs(inputs);
    const flags = detectCodecFlags(resolved);

    const videoCodecs = buildVideoCodecList(flags, resolved);
    const audioCodecs = buildAudioCodecList(flags);
    const videoAudioCodecs = audioCodecs.map((c) => c.Codec as string);

    const directPlayProfiles: DecodeProfile[] = [
        ...buildVideoDirectPlayProfiles(flags, resolved, videoAudioCodecs),
        ...buildAudioDirectPlayProfiles(resolved)
    ];

    return {
        DirectPlayProfiles: directPlayProfiles,
        VideoCodecs: videoCodecs,
        AudioCodecs: audioCodecs,
        SubtitleDelivery: buildSubtitleDelivery(resolved),
        SupportsHls: canPlayHls(
            resolved.videoProbe,
            resolved.supportsMediaSourceExtensions
        ),
        SupportsDash: false
    };
}

// ---------------------------------------------------------------------------------------------
// PlaybackOutputProfile[] (transcoding targets)
// ---------------------------------------------------------------------------------------------

/** Matches `userSettings.js#preferFmp4HlsContainer`'s default computation (enabled only on
 * platforms known to play fMP4-in-HLS reliably) without the `userSettings`/localStorage
 * dependency this pure module intentionally avoids. */
function prefersFmp4HlsContainer(browser: BrowserSignals): boolean {
    return !!(
        browser.safari ||
        browser.firefox ||
        browser.chrome ||
        browser.edgeChromium
    );
}

function outputProfile(
    type: (typeof MediaKind)[keyof typeof MediaKind],
    protocol: (typeof StreamingProtocol)[keyof typeof StreamingProtocol],
    container: string,
    videoCodecs: string[],
    audioCodecs: string[]
): PlaybackOutputProfile {
    return {
        Type: type,
        Protocol: protocol,
        Container: container,
        VideoCodecs: videoCodecs,
        AudioCodecs: audioCodecs
    };
}

function buildHlsAudioOutputProfile(
    enableFmp4Hls: boolean
): PlaybackOutputProfile {
    return outputProfile(
        MediaKind.Audio,
        StreamingProtocol.Hls,
        enableFmp4Hls ? 'mp4' : 'ts',
        [],
        ['aac']
    );
}

const HTTP_AUDIO_OUTPUT_FORMATS = ['aac', 'mp3', 'opus', 'wav'];

function buildHttpAudioOutputProfiles(
    resolved: ResolvedInputs
): PlaybackOutputProfile[] {
    const { audioProbe, browser } = resolved;
    const profiles: PlaybackOutputProfile[] = [];
    for (const format of HTTP_AUDIO_OUTPUT_FORMATS) {
        if (canPlayAudioFormat(audioProbe, format, browser)) {
            profiles.push(
                outputProfile(
                    MediaKind.Audio,
                    StreamingProtocol.Http,
                    format,
                    [],
                    [format]
                )
            );
        }
    }
    return profiles;
}

/** AV1 and HEVC in fMP4 HLS go by the family of the browser as well: some answer that they play the
 * codec, and fail with it in HLS. */
function isAv1HlsEligible(browser: BrowserSignals): boolean {
    return (
        !!browser.safari ||
        (!browser.mobile &&
            !!(
                browser.edgeChromium ||
                browser.firefox ||
                browser.chrome ||
                browser.opera
            ))
    );
}

function isHevcHlsEligible(browser: BrowserSignals): boolean {
    return (
        !!browser.edgeChromium ||
        !!browser.safari ||
        (!!browser.chrome && !browser.android) ||
        (!!browser.opera && !browser.mobile) ||
        (!!browser.firefox && (browser.versionMajor ?? 0) >= 134)
    );
}

function buildHlsFmp4VideoOutputProfile(
    resolved: ResolvedInputs,
    enableFmp4Hls: boolean
): PlaybackOutputProfile | null {
    const { videoProbe, audioProbe, browser } = resolved;
    const videoCodecs: string[] = [];
    if (canPlayAv1(videoProbe, browser) && isAv1HlsEligible(browser))
        videoCodecs.push('av1');
    if (canPlayHevc(videoProbe, browser) && isHevcHlsEligible(browser))
        videoCodecs.push('hevc');
    if (canPlayH264(videoProbe)) videoCodecs.push('h264');

    const audioCodecs: string[] = [];
    if (canPlayAudioFormat(audioProbe, 'aac', browser)) audioCodecs.push('aac');

    if (!videoCodecs.length || !audioCodecs.length || !enableFmp4Hls) {
        return null;
    }

    return outputProfile(
        MediaKind.Video,
        StreamingProtocol.Hls,
        'mp4',
        videoCodecs,
        audioCodecs
    );
}

function buildHlsTsVideoOutputProfile(
    resolved: ResolvedInputs
): PlaybackOutputProfile | null {
    const { videoProbe, audioProbe, browser } = resolved;
    const videoCodecs: string[] = [];
    if (canPlayH264(videoProbe)) videoCodecs.push('h264');

    const audioCodecs: string[] = [];
    if (canPlayAudioFormat(audioProbe, 'aac', browser)) audioCodecs.push('aac');

    if (!videoCodecs.length || !audioCodecs.length) {
        return null;
    }

    return outputProfile(
        MediaKind.Video,
        StreamingProtocol.Hls,
        'ts',
        videoCodecs,
        audioCodecs
    );
}

function buildHlsVideoOutputProfiles(
    resolved: ResolvedInputs,
    enableFmp4Hls: boolean
): PlaybackOutputProfile[] {
    return [
        buildHlsFmp4VideoOutputProfile(resolved, enableFmp4Hls),
        buildHlsTsVideoOutputProfile(resolved)
    ].filter((profile): profile is PlaybackOutputProfile => profile != null);
}

/** What the server should produce when it converts, the preferred one first. */
export function buildOutputProfiles(
    inputs: PlaybackCapabilityInputs = {}
): PlaybackOutputProfile[] {
    const resolved = resolveInputs(inputs);
    const canHls = canPlayHls(
        resolved.videoProbe,
        resolved.supportsMediaSourceExtensions
    );
    const enableFmp4Hls = prefersFmp4HlsContainer(resolved.browser);

    // Audio over HTTP does not depend on HLS.
    return [
        ...(canHls ? [buildHlsAudioOutputProfile(enableFmp4Hls)] : []),
        ...buildHttpAudioOutputProfiles(resolved),
        ...(canHls ? buildHlsVideoOutputProfiles(resolved, enableFmp4Hls) : [])
    ];
}

/** Both parts together, as `POST /Playback/Sessions` takes them. */
export function buildClientCapabilities(
    inputs: PlaybackCapabilityInputs = {}
): PlaybackClientCapabilities {
    return {
        Decode: buildDecodeCapabilities(inputs),
        OutputProfiles: buildOutputProfiles(inputs)
    };
}

// ---------------------------------------------------------------------------------------------
// PlaybackConstraints - pure request-field mapping, no browser detection involved.
// ---------------------------------------------------------------------------------------------

/** What one playback asks for: what it forbids, its limits, its tracks and where it starts. */
export interface PlaybackConstraintsRequest {
    allowDirectPlay?: boolean;
    allowDirectStream?: boolean;
    allowTranscoding?: boolean;
    allowVideoStreamCopy?: boolean;
    allowAudioStreamCopy?: boolean;
    maxBitrate?: number | null;
    maxAudioChannels?: number | null;
    preferredAudioStreamIndex?: number | null;
    preferredSubtitleStreamIndex?: number | null;
    subtitleMode?: (typeof SubtitlePlaybackMode)[keyof typeof SubtitlePlaybackMode];
    preferredSubtitleLanguages?: string[];
    alwaysBurnInSubtitleWhenTranscoding?: boolean;
    startTimeTicks?: number;
    screenSize?: Resolution;
}

/** The size of the screen in its own pixels, for the server to convert no larger than that. */
export function getScreenSize(
    device: BrowserSignals = detectBrowser() as BrowserSignals,
    { screen, devicePixelRatio } = window
): Resolution | undefined {
    // A television has its interface drawn smaller than what it shows a film with.
    if (device.tv) return undefined;

    // A page that is zoomed out has a ratio under one, on the same screen.
    const ratio = Math.max(1, devicePixelRatio || 1);
    const sides = [screen.width, screen.height].map((side) =>
        Math.round(side * ratio)
    );
    // A phone is turned to watch a film.
    const [Height, Width] = sides.sort((a, b) => a - b);
    return Height > 0 ? { Width, Height } : undefined;
}

/** Builds the native `PlaybackConstraints` from a caller's request - independent of browser
 * detection (unlike `buildDecodeCapabilities`/`buildOutputProfiles`, this has nothing to probe). */
export function buildPlaybackConstraints(
    request: PlaybackConstraintsRequest = {}
): PlaybackConstraints {
    return {
        AllowDirectPlay: request.allowDirectPlay ?? true,
        AllowDirectStream: request.allowDirectStream ?? true,
        AllowTranscoding: request.allowTranscoding ?? true,
        AllowVideoStreamCopy: request.allowVideoStreamCopy ?? true,
        AllowAudioStreamCopy: request.allowAudioStreamCopy ?? true,
        MaxBitrate: request.maxBitrate ?? null,
        MaxAudioChannels: request.maxAudioChannels ?? null,
        PreferredAudioStreamIndex: request.preferredAudioStreamIndex ?? null,
        PreferredSubtitleStreamIndex:
            request.preferredSubtitleStreamIndex ?? null,
        SubtitleMode: request.subtitleMode ?? SubtitlePlaybackMode.Default,
        PreferredSubtitleLanguages: request.preferredSubtitleLanguages ?? [],
        AlwaysBurnInSubtitleWhenTranscoding:
            request.alwaysBurnInSubtitleWhenTranscoding ?? false,
        StartTimeTicks: request.startTimeTicks ?? 0,
        ScreenSize: request.screenSize
    };
}
