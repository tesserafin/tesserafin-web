/**
 * Who may not manage packs sees them, and no control to change them. The right is one of its own: an
 * administrator without it is no manager.
 */
import { expect, test } from '../support/test';
import {
    PAGE,
    cardTitles,
    openList,
    openPack,
    sel,
    settled
} from './support/harness';
import { ADMINISTRATOR, VIEWER, servePacks } from './support/packs';
import type { Server } from '../support/server';

const MANAGEMENT_MARKERS = [
    'manager',
    'create',
    'manage-list',
    'rename',
    'delete',
    'move-up',
    'move-down',
    'detail-manager',
    'detail-rename',
    'detail-delete'
];

/** What the page asked the server to change about packs. */
const changes = ({ requests }: Server) =>
    requests.filter((asked) => /^(POST|DELETE) .*ContentPacks/.test(asked));

for (const [label, user] of [
    ['an ordinary viewer', VIEWER],
    ['an administrator without the capability', ADMINISTRATOR]
] as const) {
    test.describe(label, () => {
        test('browses the list and a pack, with no management affordance anywhere', async ({
            page,
            serve
        }) => {
            const server = await servePacks(serve, { user });

            await openList(page);
            await settled(page);

            // The browse half is untouched: same packs, same order, same server projections.
            expect(await cardTitles(page)).toEqual([
                'Weeknights',
                'Archive',
                'Nothing yet'
            ]);

            for (const marker of MANAGEMENT_MARKERS) {
                await expect(page.locator(sel(marker))).toHaveCount(0);
            }

            await openPack(page, 'pack-weeknights');
            await settled(page);
            await expect(page.locator(sel('pack-name'))).toHaveText(
                'Weeknights'
            );
            await expect(page.locator(sel('pack-count'))).toContainText('9');
            expect(await cardTitles(page)).toEqual([
                'Fixture Movie',
                'Episode 1',
                'Fixture Album',
                'Fixture Book'
            ]);

            for (const marker of MANAGEMENT_MARKERS) {
                await expect(page.locator(sel(marker))).toHaveCount(0);
            }

            // No management state is reachable, so no dialog exists to be opened by any means.
            await expect(page.locator('[role="dialog"]')).toHaveCount(0);
            expect(changes(server)).toEqual([]);
        });

        test('the Item Details assignment affordance is absent too', async ({
            page,
            serve
        }) => {
            await servePacks(serve, { user });

            await page.goto('/#/details?id=movie-1&serverId=server-1');
            await page.waitForSelector(
                '#itemDetailPage [data-detail-section="nameContainer"] h1',
                { timeout: 45_000 }
            );

            await expect(
                page.locator(
                    '#itemDetailPage [data-detail-action="btnContentPacks"]'
                )
            ).toHaveCount(0);
            // The ordinary actions are still there: only the M2 affordance is gated.
            await expect(
                page.locator('#itemDetailPage [data-detail-action="btnPlay"]')
            ).toBeVisible();
        });
    });
}

test.describe('fail-closed', () => {
    test('a non-manager who reaches the detail route directly still gets no controls', async ({
        page,
        serve
    }) => {
        const server = await servePacks(serve, { user: VIEWER });

        // Straight to the deep link, with no list visit in between: the gate is not a side effect
        // of having rendered the mosaic first.
        await openPack(page, 'pack-archive');
        await settled(page);

        await expect(page.locator(sel('pack-name'))).toHaveText('Archive');
        await expect(page.locator(sel('detail-manager'))).toHaveCount(0);
        expect(changes(server)).toEqual([]);
    });

    test('the capability, not the role, is what the client read', async ({
        page,
        serve
    }) => {
        const server = await servePacks(serve, { user: ADMINISTRATOR });
        await openList(page);
        await settled(page);
        await expect(page.locator(sel('manager'))).toHaveCount(0);

        // Same account, same session, capability flipped: the controls appear. That is the only
        // difference between this navigation and the one above.
        server.users[0].policy = { EnableContentPackManagement: true };
        await page.reload();
        await page.waitForSelector(`${PAGE} ${sel('mosaic-heading')}`, {
            timeout: 45_000
        });
        await settled(page);
        await expect(page.locator(sel('manager'))).toHaveCount(1);
    });
});
