/**
 * The profiles of `VideoCodecCapability.Profiles`, from what the browser's `canPlayType` answers.
 *
 * On the server the list is a restriction. An empty one restricts nothing; with any other, a stream
 * whose ffprobe profile name is not in the list (compared ignoring case) is transcoded. Hence:
 *
 * - A profile is listed only when one of its own strings answers `'probably'`. `'maybe'` proves
 *   nothing: Chromium says it of High 4:4:4 H.264, which it cannot decode.
 * - A name the server does not know is not refused, it never matches: the stream is transcoded for
 *   ever, without an error. The names below are the ones ffprobe writes.
 * - No proof at all gives `[]`, which leaves the decision to the server.
 *
 * This file imports nothing, so that a Playwright spec can load it as it is.
 */

export type CanPlayType = (type: string) => string;

export interface ProfileProbeSpec {
    /** As ffprobe writes it. */
    readonly profile: string;
    /** Any of them proves the profile: another tag for the same codec, or another level. */
    readonly mimeTypes: readonly string[];
}

/** By codec, weakest profile first. A codec that is not here gets no restriction. */
export const VIDEO_CODEC_PROFILE_PROBES: Readonly<
    Record<string, readonly ProfileProbeSpec[]>
> = {
    // avc1.PPCCLL: profile_idc, constraint flags, level_idc. The level is low (1E = 3.0) where it
    // can be, so that the answer is about the profile.
    h264: [
        {
            profile: 'constrained baseline',
            mimeTypes: ['video/mp4; codecs="avc1.42E01E"']
        },
        {
            profile: 'baseline',
            mimeTypes: ['video/mp4; codecs="avc1.42001E"']
        },
        {
            profile: 'main',
            mimeTypes: [
                'video/mp4; codecs="avc1.4D401E"',
                'video/mp4; codecs="avc1.4D001E"'
            ]
        },
        {
            profile: 'high',
            mimeTypes: [
                'video/mp4; codecs="avc1.64001E"',
                'video/mp4; codecs="avc1.640028"'
            ]
        },
        {
            profile: 'high 10',
            mimeTypes: [
                'video/mp4; codecs="avc1.6E001E"',
                'video/mp4; codecs="avc1.6E0033"'
            ]
        }
    ],
    // hvc1 or hev1, then profile (1 = Main, 2 = Main 10), compatibility and level.
    hevc: [
        {
            profile: 'main',
            mimeTypes: [
                'video/mp4; codecs="hvc1.1.4.L123"',
                'video/mp4; codecs="hev1.1.4.L123"',
                'video/mp4; codecs="hvc1.1.6.L93.B0"',
                'video/mp4; codecs="hev1.1.6.L93.B0"'
            ]
        },
        {
            profile: 'main 10',
            mimeTypes: [
                'video/mp4; codecs="hvc1.2.4.L123"',
                'video/mp4; codecs="hev1.2.4.L123"',
                'video/mp4; codecs="hvc1.2.4.L120.B0"',
                'video/mp4; codecs="hev1.2.4.L120.B0"'
            ]
        }
    ],
    // av01.PROFILE.LEVEL.DEPTH. Chromium also says 'probably' to High (1) and Professional (2).
    av1: [
        {
            profile: 'main',
            mimeTypes: [
                'video/mp4; codecs="av01.0.05M.08"',
                'video/mp4; codecs="av01.0.15M.08"'
            ]
        }
    ]
};

/** The part of `BrowserSignals` (`tesserafinPlaybackCapabilities.ts`) that is read here. */
export interface ProfileBrowserSignals {
    safari?: boolean;
    iOS?: boolean;
    edge?: boolean;
    mobile?: boolean;
}

/** Safari, old Edge and phones answer `'probably'` to High 10 H.264 and then fail to play it. */
function isVetoed(
    codec: string,
    profile: string,
    browser: ProfileBrowserSignals
): boolean {
    if (codec === 'h264' && profile === 'high 10') {
        return !!(
            browser.safari ||
            browser.iOS ||
            browser.edge ||
            browser.mobile
        );
    }
    return false;
}

/** The profiles of a codec that `canPlayType` proves, in the order of the table. */
export function deriveCodecProfiles(
    codec: string,
    canPlayType: CanPlayType,
    browser: ProfileBrowserSignals = {}
): string[] {
    return (VIDEO_CODEC_PROFILE_PROBES[codec] ?? [])
        .filter(
            ({ profile, mimeTypes }) =>
                !isVetoed(codec, profile, browser) &&
                mimeTypes.some((type) => canPlayType(type) === 'probably')
        )
        .map(({ profile }) => profile);
}
