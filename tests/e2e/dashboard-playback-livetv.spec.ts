import { expect, test } from '@playwright/test';

import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { signIn } from './support/b2';
import { openDashboardRoute, waitAuthenticatedOk } from './support/calls';
import { withApi } from './support/server';

/**
 * The playback settings, the recording settings, and the tuner and guide provider cards of the dashboard,
 * against a real server: every call reaches it authenticated and succeeds.
 */

const SETTINGS_PAGES = [
    {
        route: 'playback/resume',
        page: '#playbackConfigurationPage',
        saves: /\/System\/Configuration$/i
    },
    {
        route: 'playback/streaming',
        page: '#streamingSettingsPage',
        saves: /\/System\/Configuration$/i
    },
    {
        route: 'playback/trickplay',
        page: '#trickplayConfigurationPage',
        saves: /\/System\/Configuration$/i
    },
    {
        route: 'playback/transcoding',
        page: '#encodingSettingsPage',
        saves: /\/System\/Configuration\/encoding$/i
    },
    {
        route: 'livetv/recordings',
        page: '#liveTvSettingsPage',
        saves: /\/System\/Configuration\/livetv$/i
    }
];

test.describe('dashboard playback and Live TV', () => {
    test.beforeEach(async ({ page }) => {
        await signIn(page);
    });

    for (const { route, page: pageId, saves } of SETTINGS_PAGES) {
        test(`${route}: Save writes the configuration`, async ({ page }) => {
            await openDashboardRoute(page, route);
            const save = page
                .locator(pageId)
                .getByRole('button', { name: 'Save' });
            await expect(save).toBeVisible({ timeout: 15_000 });
            const saved = waitAuthenticatedOk(page, saves, 'POST');
            await save.click();
            await saved;
        });
    }

    test('Live TV: delete a tuner and a guide provider', async ({ page }) => {
        const stamp = Date.now();
        const tunerName = `step3-tuner-${stamp}`;
        // The server reads the playlist when the tuner is added; it runs on this host.
        const dir = mkdtempSync(join(tmpdir(), 'step3-livetv-'));
        const playlist = join(dir, 'channels.m3u');
        writeFileSync(
            playlist,
            '#EXTM3U\n#EXTINF:-1 tvg-id="step3",Step 3\nhttp://127.0.0.1:9/stream.ts\n'
        );
        const guide = join(dir, `${stamp}.xml`);
        writeFileSync(
            guide,
            '<?xml version="1.0" encoding="UTF-8"?>\n<tv><channel id="step3"><display-name>Step 3</display-name></channel></tv>\n'
        );
        try {
            await withApi(async ({ api }) => {
                const addedTuner = await api.post('/LiveTv/TunerHosts', {
                    data: {
                        Type: 'm3u',
                        Url: playlist,
                        FriendlyName: tunerName
                    }
                });
                expect(addedTuner.status(), 'tuner').toBeLessThan(300);
                const addedGuide = await api.post('/LiveTv/ListingProviders', {
                    params: { validateListings: 'false' },
                    data: { Type: 'xmltv', Path: guide }
                });
                expect(addedGuide.status(), 'guide').toBeLessThan(300);
            });
        } finally {
            rmSync(dir, { recursive: true, force: true });
        }

        const loaded = waitAuthenticatedOk(
            page,
            /\/System\/Configuration\/livetv$/i,
            'GET'
        );
        await openDashboardRoute(page, 'livetv');
        await loaded;
        const statusPage = page.locator('#liveTvStatusPage');

        const tuner = statusPage
            .locator('.MuiCard-root')
            .filter({ hasText: tunerName });
        await expect(tuner).toHaveCount(1, { timeout: 15_000 });
        await tuner.getByRole('button').last().click();
        await page.getByRole('menuitem', { name: 'Delete' }).click();
        const tunerDeleted = waitAuthenticatedOk(
            page,
            /\/LiveTv\/TunerHosts$/i,
            'DELETE'
        );
        await page
            .getByRole('dialog')
            .getByRole('button', { name: 'Delete' })
            .click();
        await tunerDeleted;
        await expect(tuner).toHaveCount(0, { timeout: 15_000 });

        const provider = statusPage
            .getByRole('listitem')
            .filter({ hasText: `${stamp}.xml` });
        await expect(provider).toHaveCount(1, { timeout: 15_000 });
        await provider.getByRole('button').last().click();
        await page.getByRole('menuitem', { name: 'Delete' }).click();
        const providerDeleted = waitAuthenticatedOk(
            page,
            /\/LiveTv\/ListingProviders$/i,
            'DELETE'
        );
        await page
            .getByRole('dialog')
            .getByRole('button', { name: 'Delete' })
            .click();
        await providerDeleted;
        await expect(provider).toHaveCount(0, { timeout: 15_000 });
    });
});
