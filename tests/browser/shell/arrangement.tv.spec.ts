/**
 * The television row of the layout reach matrix (#139 gates 4 and 5).
 *
 * At TV width the primary navigation is the toolbar, and `proveArrangementReach` asserts the
 * application agrees it is in TV layout before it asserts anything else.
 */
import { MODERN_TV, proveArrangementReach } from './support/arrangement';
import { expect, test } from '../wizard/support/harness';

test(`the arrangement reaches ${MODERN_TV.label}`, async ({
    page,
    baseURL
}) => {
    const row = await proveArrangementReach(page, baseURL!, MODERN_TV);

    expect(row.settingReachable).toBe(true);
    expect(row.persistsServerSide).toBe(true);
    expect(row.navigationChanges).toBe(true);
});
