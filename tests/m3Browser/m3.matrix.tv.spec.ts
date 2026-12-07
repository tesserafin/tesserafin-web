/**
 * The television row of the layout reach matrix (#139 gates 4 and 5).
 *
 * Since #129 a television boots the main shell: at TV width its primary navigation is the modern
 * toolbar, and `proveArrangementReach` asserts the application agrees it is in TV layout before it
 * asserts anything else.
 */
import { MODERN_TV, proveArrangementReach } from './support/layoutMatrix';
import { expect, test } from './support/harness';

test(`the arrangement reaches ${MODERN_TV.label}`, async ({
    page,
    baseURL
}) => {
    const row = await proveArrangementReach(page, baseURL!, MODERN_TV);

    expect(row.settingReachable).toBe(true);
    expect(row.persistsServerSide).toBe(true);
    expect(row.navigationChanges).toBe(true);
});
