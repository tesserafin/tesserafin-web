import { describe, expect, it } from 'vitest';

import { nextTrackIndex } from './trackContinuation';

const audio = {
    Type: 'Audio',
    Index: 8,
    Language: 'fra',
    Codec: 'aac',
    DisplayTitle: 'Stereo'
} as const;
const subtitle = { Type: 'Subtitle', Index: 3, Language: 'eng' } as const;

describe('track continuation between files', () => {
    it('uses the stream index, even with sparse indices and a different codec', () => {
        expect(
            nextTrackIndex(
                'Audio',
                8,
                [subtitle, audio],
                [
                    { ...audio, Language: 'eng' },
                    { Type: 'Audio', Index: 0, Language: 'FRA', Codec: 'opus' }
                ]
            )
        ).toBe(0);
    });

    it('never substitutes an unrelated language with the same title and codec', () => {
        expect(
            nextTrackIndex('Audio', 8, [audio], [{ ...audio, Language: 'eng' }])
        ).toBeUndefined();
    });

    it.each(['und', '', null])(
        'defers to server defaults for language %s',
        (Language) => {
            expect(
                nextTrackIndex('Audio', 8, [{ ...audio, Language }], [audio])
            ).toBeUndefined();
        }
    );

    it.each(['IsForced', 'IsHearingImpaired'] as const)(
        'preserves %s in both directions',
        (flag) => {
            const special = { ...subtitle, Index: 7, [flag]: true };
            expect(
                nextTrackIndex('Subtitle', 3, [subtitle], [special])
            ).toBeUndefined();
            expect(
                nextTrackIndex(
                    'Subtitle',
                    7,
                    [special],
                    [subtitle, { ...special, Index: 10 }]
                )
            ).toBe(10);
        }
    );

    it('keeps subtitles off without metadata', () => {
        expect(nextTrackIndex('Subtitle', -1, null, null)).toBe(-1);
    });

    it('prefers a matching track title over a matching codec', () => {
        expect(
            nextTrackIndex(
                'Audio',
                8,
                [{ ...audio, Title: 'Main' }],
                [
                    { ...audio, Title: 'Commentary' },
                    { ...audio, Index: 1, Title: 'Main', Codec: 'ac3' }
                ]
            )
        ).toBe(1);
    });

    it('ignores a stale selection or missing streams', () => {
        expect(nextTrackIndex('Audio', 0, [audio], [audio])).toBeUndefined();
        expect(nextTrackIndex('Audio', 8, [audio], null)).toBeUndefined();
    });
});
