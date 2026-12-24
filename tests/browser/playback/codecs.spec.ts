/**
 * What Chromium and Firefox answer to the strings of `VIDEO_CODEC_PROFILE_PROBES`. jsdom answers `''`
 * to everything, so `videoCodecProfiles.test.ts` would pass with a table full of typos.
 */
import type { Page } from '@playwright/test';

import { expect, test } from '../../support/test';
import {
    VIDEO_CODEC_PROFILE_PROBES,
    deriveCodecProfiles
} from '../../../src/scripts/videoCodecProfiles';

const ask = (page: Page, types: readonly string[]) =>
    page.evaluate((list) => {
        const video = document.createElement('video');
        return Object.fromEntries(
            list.map((type) => [type, video.canPlayType(type)])
        );
    }, types);

// Not HEVC: the same Chromium plays it with a window and not without.
test('the strings for H.264 are ones the browser knows', async ({ page }) => {
    const answers = await ask(
        page,
        VIDEO_CODEC_PROFILE_PROBES.h264.flatMap((probe) => probe.mimeTypes)
    );
    expect(deriveCodecProfiles('h264', (type) => answers[type], {})).toEqual(
        expect.arrayContaining(['constrained baseline', 'main', 'high'])
    );
});

test('an answer short of "probably" claims no profile', async ({ page }) => {
    const answers = await ask(page, [
        'video/mp4',
        'video/mp4; codecs="totally.bogus.codec"'
    ]);
    expect(Object.values(answers)).toEqual(['maybe', '']);
    for (const answer of Object.values(answers)) {
        expect(deriveCodecProfiles('h264', () => answer, {})).toEqual([]);
    }
});
