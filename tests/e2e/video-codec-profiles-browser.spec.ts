import { appendFileSync } from 'node:fs';

import { expect, test } from './support/origin-inventory';

import {
    VIDEO_CODEC_PROFILE_PROBES,
    deriveCodecProfiles
} from '../../src/scripts/videoCodecProfiles';

/**
 * The strings of `VIDEO_CODEC_PROFILE_PROBES` are ones a browser knows: jsdom answers `''` to everything,
 * so `videoCodecProfiles.test.ts`, which proves the mapping, would pass with a table full of typos.
 * The page stays on `about:blank`, there is no server.
 *
 * Nothing is asserted about HEVC: the same Chromium says `''` headless and `probably` with a window. It
 * says `maybe` to High 4:4:4 H.264, which it cannot decode, hence `maybe` counts for nothing.
 */

const NEGATIVE_CONTROLS = {
    /** Answers `"maybe"` on Chromium: a real, reproducible inconclusive result. */
    high444: 'video/mp4; codecs="avc1.F4001E"',
    /** Answers `""`: a string no browser can claim. */
    nonsense: 'video/mp4; codecs="totally.bogus.codec"',
    /** Answers `"maybe"`: the container alone proves no codec, let alone a profile. */
    containerOnly: 'video/mp4'
};

function allTableMimeTypes(): string[] {
    return Object.values(VIDEO_CODEC_PROFILE_PROBES).flatMap((specs) =>
        specs.flatMap((spec) => [...spec.mimeTypes])
    );
}

async function probeInBrowser(
    page: import('@playwright/test').Page,
    mimeTypes: string[]
): Promise<Record<string, string>> {
    return page.evaluate((types) => {
        const element = document.createElement('video');
        const out: Record<string, string> = {};
        for (const type of types) {
            out[type] = element.canPlayType(type);
        }
        return out;
    }, mimeTypes);
}

test.describe('videoCodecProfiles against a REAL canPlayType', () => {
    test('records the raw per-string answers and the profiles they derive', async ({
        page,
        browserName
    }, testInfo) => {
        const mimeTypes = [
            ...allTableMimeTypes(),
            ...Object.values(NEGATIVE_CONTROLS)
        ];
        const answers = await probeInBrowser(page, mimeTypes);
        const version = page.context().browser()?.version() ?? 'unknown';
        const userAgent = await page.evaluate(() => navigator.userAgent);

        // The observations themselves are the deliverable: a run that goes green without printing
        // what the browser actually said would be worth very little.
        console.log(`[probe] ${browserName} ${version}`);
        console.log(`[probe] UA: ${userAgent}`);
        for (const [type, answer] of Object.entries(answers)) {
            console.log(`[probe] ${JSON.stringify(answer).padEnd(12)} ${type}`);
        }

        const derived: Record<string, string[]> = {};
        for (const codec of Object.keys(VIDEO_CODEC_PROFILE_PROBES)) {
            derived[codec] = deriveCodecProfiles(
                codec,
                (type) => answers[type] ?? '',
                {}
            );
        }
        console.log(`[probe] derived=${JSON.stringify(derived)}`);
        const evidence = JSON.stringify(
            {
                browser: browserName,
                version,
                userAgent,
                platform: process.platform,
                architecture: process.arch,
                scope: 'canPlayType observations, not decoded-frame/HDR/DirectPlay acceptance',
                answers,
                derived
            },
            null,
            2
        );
        await testInfo.attach('codec-profile-observations.json', {
            body: evidence,
            contentType: 'application/json'
        });
        // Keep bounded public observations durable without consuming artifact storage.
        // No server, media URL, account, credential or household data is involved.
        if (process.env.GITHUB_STEP_SUMMARY) {
            appendFileSync(
                process.env.GITHUB_STEP_SUMMARY,
                `## Codec probes: ${browserName} ${version}\n\n` +
                    `\`\`\`json\n${evidence}\n\`\`\`\n\n`
            );
        }

        // Anti-vacuity: every table string must have been asked and answered with one of the three
        // specified values. A typo'd MIME string would still return '' here, so the checks below
        // (H.264 must be provable, negative controls must NOT be) are what actually catch that.
        for (const type of allTableMimeTypes()) {
            expect(
                answers[type],
                `no answer recorded for ${type}`
            ).toBeDefined();
            expect(['probably', 'maybe', ''], `answer for ${type}`).toContain(
                answers[type]
            );
        }
    });

    test('H.264 profiles are genuinely provable in this browser, from the table strings alone', async ({
        page
    }) => {
        const answers = await probeInBrowser(page, allTableMimeTypes());
        const profiles = deriveCodecProfiles(
            'h264',
            (type) => answers[type] ?? '',
            {}
        );
        console.log(`[probe] h264 profiles=${JSON.stringify(profiles)}`);

        // The load-bearing check on the table's spelling: every mainstream browser decodes H.264
        // Main and High, so if these strings were malformed they would answer '' and this fails.
        // Deliberately NOT asserted for HEVC (headless/headed divergence, see the file doc) nor as
        // an exact list (a future Chromium dropping a profile is news, not a test failure here).
        expect(profiles).toContain('main');
        expect(profiles).toContain('high');
        expect(profiles).toContain('constrained baseline');

        // Deterministic order, straight off a real browser's answers.
        expect(profiles).toEqual(
            [
                'constrained baseline',
                'baseline',
                'main',
                'high',
                'high 10'
            ].filter((p) => profiles.includes(p))
        );
        // Dedup, straight off a real browser's answers.
        expect(new Set(profiles).size).toBe(profiles.length);
    });

    test('an inconclusive real answer never becomes a claimed profile', async ({
        page
    }) => {
        const answers = await probeInBrowser(
            page,
            Object.values(NEGATIVE_CONTROLS)
        );
        console.log(`[probe] negative controls=${JSON.stringify(answers)}`);

        // The container-only string is the canonical 'maybe' and must stay out of any table row.
        expect(allTableMimeTypes()).not.toContain(
            NEGATIVE_CONTROLS.containerOnly
        );
        expect(allTableMimeTypes()).not.toContain(NEGATIVE_CONTROLS.high444);

        // The high-4:4:4 answer is browser/build-specific. A positive API answer is
        // confidence, not a decoded-frame proof; never turn Chromium's old answer
        // into a universal Firefox/hardware expectation.
        const inconclusive = Object.values(answers).filter(
            (answer) => answer !== 'probably'
        );
        expect(inconclusive.length).toBeGreaterThan(0);
        for (const answer of inconclusive) {
            expect(deriveCodecProfiles('h264', () => answer, {})).toEqual([]);
        }

        expect(answers[NEGATIVE_CONTROLS.nonsense]).toBe('');
    });

    test('every codec in the table yields a deterministic, deduplicated list from the real browser', async ({
        page
    }) => {
        const answers = await probeInBrowser(page, allTableMimeTypes());
        const read = (type: string) => answers[type] ?? '';

        for (const codec of Object.keys(VIDEO_CODEC_PROFILE_PROBES)) {
            const first = deriveCodecProfiles(codec, read, {});
            const second = deriveCodecProfiles(codec, read, {});
            expect(second, `codec ${codec} is not deterministic`).toEqual(
                first
            );
            expect(
                new Set(first).size,
                `codec ${codec} emitted a duplicate`
            ).toBe(first.length);
        }

        // Codecs outside the closed table stay unrestricted no matter what this browser can decode.
        expect(deriveCodecProfiles('vp9', read, {})).toEqual([]);
        expect(deriveCodecProfiles('vp8', read, {})).toEqual([]);
    });
});
