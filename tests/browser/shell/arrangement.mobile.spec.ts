/**
 * The phone row of the layout reach matrix (#139 gates 4 and 5).
 *
 * Runs in the `mobile` project against a real `Pixel 7` descriptor rather than a narrow desktop
 * window: reflow and touch are the two things a resized desktop cannot report honestly.
 */
import { MODERN_MOBILE, proveArrangementReach } from './support/arrangement';
import { expect, test } from '../wizard/support/harness';

test(`the arrangement reaches ${MODERN_MOBILE.label}`, async ({
    page,
    baseURL
}) => {
    const row = await proveArrangementReach(page, baseURL!, MODERN_MOBILE);

    expect(row.settingReachable).toBe(true);
    expect(row.persistsServerSide).toBe(true);
    expect(row.navigationChanges).toBe(true);
});
