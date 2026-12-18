/**
 * RFC-0010 S3: the Jellyfin import wizard, Connect → Map → Review, against a real Tesserafin
 * (server ci/serve-e2e.sh) and a real Jellyfin that indexes the same films under another folder.
 * Run through scripts/jellyfin-import-e2e.sh, which starts Jellyfin and sets the variables below;
 * skipped anywhere else.
 */
import { readFileSync } from 'node:fs';

import { expect, type Page, type Response, test } from '@playwright/test';

import { signIn, USER } from './support/b2';

const JELLYFIN_URL = process.env.JELLYFIN_IMPORT_E2E_URL ?? '';
const KEY_FILE = process.env.JELLYFIN_IMPORT_E2E_KEY_FILE ?? '';
const SOURCE_FOLDER = process.env.JELLYFIN_IMPORT_E2E_SOURCE_FOLDER ?? '';
const TARGET_FOLDER = process.env.JELLYFIN_IMPORT_E2E_TARGET_FOLDER ?? '';
const MEMBER = process.env.JELLYFIN_IMPORT_E2E_MEMBER ?? '';

test.skip(!JELLYFIN_URL || !KEY_FILE, 'needs scripts/jellyfin-import-e2e.sh');

const openRoute = (page: Page, route: string) =>
    page.evaluate((hash) => {
        window.location.hash = hash;
    }, `#/dashboard/${route}`);

test('Connect, map and review a real Jellyfin import, without the key ever coming back', async ({
    page
}) => {
    const apiKey = readFileSync(KEY_FILE, 'utf8').trim();
    const adoptionBodies: Promise<string>[] = [];
    page.on('response', (response: Response) => {
        if (/\/Adoption\//i.test(new URL(response.url()).pathname)) {
            adoptionBodies.push(response.text().catch(() => ''));
        }
    });

    await signIn(page);
    await openRoute(page, 'jellyfin-import');
    await expect(
        page.getByRole('heading', { name: 'Import from Jellyfin' })
    ).toBeVisible({ timeout: 15_000 });

    // A public address over plain http is refused by the server, and the wizard says why.
    await page.getByLabel('Jellyfin server address').fill('http://example.com');
    await page.getByLabel('Jellyfin API key').fill(apiKey);
    await page.getByRole('button', { name: 'Read Jellyfin' }).click();
    await expect(
        page.locator('[data-refusal-code="source-url-https-required"]')
    ).toBeVisible();

    // Connect.
    await page.getByLabel('Jellyfin server address').fill(JELLYFIN_URL);
    await page.getByLabel('Jellyfin API key').fill(apiKey);
    const started = page.waitForResponse(
        (r) =>
            /\/Adoption\/Jellyfin\/Sessions$/i.test(
                new URL(r.url()).pathname
            ) && r.request().method() === 'POST'
    );
    await page.getByRole('button', { name: 'Read Jellyfin' }).click();
    expect((await started).status()).toBe(202);
    await expect(page).toHaveURL(
        /#\/dashboard\/jellyfin-import\/[0-9a-f-]{32,36}$/
    );

    // Map: the server's suggestion — same-name account mapped, the other one created, one folder pair.
    const accounts = page.getByRole('table', { name: 'Accounts' });
    await expect(accounts).toBeVisible({ timeout: 120_000 });
    const adminRow = accounts.locator(`[data-source-user="${USER}"]`);
    await expect(adminRow.getByLabel('Action')).toHaveText(
        'Use an existing account'
    );
    await expect(adminRow.getByLabel('Tesserafin account')).toHaveText(USER);
    const memberRow = accounts.locator(`[data-source-user="${MEMBER}"]`);
    await expect(memberRow.getByLabel('Action')).toHaveText(
        'Create an account'
    );
    await expect(memberRow.getByLabel('New account name')).toHaveValue(MEMBER);
    const pair = page.locator('[data-path-row]');
    await expect(pair).toHaveCount(1);
    await expect(pair.getByLabel('Jellyfin folder')).toHaveValue(SOURCE_FOLDER);
    await expect(pair.getByLabel('Tesserafin folder')).toHaveValue(
        TARGET_FOLDER
    );

    // Review: what the page shows is the plan the server returned.
    const planned = page.waitForResponse(
        (r) =>
            /\/Plan$/i.test(new URL(r.url()).pathname) &&
            r.request().method() === 'PUT'
    );
    await page.getByRole('button', { name: 'Build the plan' }).click();
    const planResponse = await planned;
    expect(planResponse.status()).toBe(200);
    const plan = (await planResponse.json()) as {
        Accounts: Record<string, number | string>[];
    };
    await expect(page).toHaveURL(/\/review$/);
    await expect(
        page.getByText(
            'This is a preview. Nothing has been written to Tesserafin.'
        )
    ).toBeVisible();

    const sum = (category: string) =>
        plan.Accounts.reduce((n, a) => n + Number(a[category] ?? 0), 0);
    expect(sum('Import')).toBe(3);
    for (const category of ['Import', 'Ignored', 'Conflict', 'Unmatched']) {
        await expect(
            page.locator(`[data-category="${category}"] p`).first()
        ).toHaveText(String(sum(category)));
    }
    const records = page.getByRole('table', { name: 'Details' });
    await expect(records.locator('[data-record-status="Import"]')).toHaveCount(
        3
    );
    await expect(records).toContainText('Smoke Test Movie');
    await expect(records).toContainText('Resume at 0:00:01');

    // The key went to the server once and never came back in any adoption response.
    const bodies = await Promise.all(adoptionBodies);
    expect(bodies.length).toBeGreaterThan(3);
    expect(bodies.filter((b) => b.includes(apiKey))).toEqual([]);
    await expect(page.getByLabel('Jellyfin API key')).toHaveCount(0);

    await page.screenshot({
        path: 'test-results/jellyfin-import-review.png',
        fullPage: true
    });
});
