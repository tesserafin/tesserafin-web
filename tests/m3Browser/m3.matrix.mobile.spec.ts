/**
 * The phone row of the layout reach matrix (#139 gates 4 and 5).
 *
 * A phone has one shell: `layout=mobile` boots the modern app. The legacy phone layout is gone
 * (#129), and a stored `mobile-legacy` falls back to the main shell.
 *
 * Runs in the `mobile` project against a real `Pixel 7` descriptor rather than a narrow desktop
 * window: reflow and touch are the two things a resized desktop cannot report honestly.
 */
import { MODERN_MOBILE, proveArrangementReach } from './support/layoutMatrix';
import { expect, test } from './support/harness';

for (const layoutCase of [MODERN_MOBILE]) {
    test(`the arrangement reaches ${layoutCase.label}`, async ({
        page,
        baseURL
    }) => {
        const row = await proveArrangementReach(page, baseURL!, layoutCase);

        expect(row.settingReachable).toBe(true);
        expect(row.persistsServerSide).toBe(true);
        expect(row.navigationChanges).toBe(true);
    });
}
