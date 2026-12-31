/**
 * RFC-0010 S3 + S4: the import wizard, Connect → Map → Review → Import → Roll back,
 * against a real Tesserafin
 * (server ci/serve-e2e.sh) and a real Jellyfin or Plex that indexes the same films under another folder.
 * Run through scripts/server-import-e2e.sh, which starts that server and sets the variables below;
 * skipped anywhere else.
 */
import { readFileSync } from 'node:fs';

import type { Response } from '@playwright/test';

import { expect, test } from '../support/test';
import { signIn } from './support/b2';
import { openDashboardRoute } from './support/calls';
import { BASE_URL, signInToApi, USER } from './support/server';

const SOURCE = process.env.SERVER_IMPORT_E2E_SOURCE ?? 'Jellyfin';
const KEY_LABEL = SOURCE === 'Plex' ? 'Plex token' : 'Jellyfin API key';
const SOURCE_URL = process.env.SERVER_IMPORT_E2E_URL ?? '';
const KEY_FILE = process.env.SERVER_IMPORT_E2E_KEY_FILE ?? '';
const SOURCE_FOLDER = process.env.SERVER_IMPORT_E2E_SOURCE_FOLDER ?? '';
const TARGET_FOLDER = process.env.SERVER_IMPORT_E2E_TARGET_FOLDER ?? '';
const MEMBER = process.env.SERVER_IMPORT_E2E_MEMBER ?? '';
const MEMBER_PASSWORD = 'e2e-member-password-7f3a';
const MEMBER_OWN_PASSWORD = 'e2e-member-own-password-91c2';
const LIBRARY = process.env.SERVER_IMPORT_E2E_LIBRARY ?? '';
const RESUME_TICKS = 10_000_000; // the script seeds the member at 1 s on that server
const TICKS_PER_SECOND = 10_000_000;

test.skip(!SOURCE_URL || !KEY_FILE, 'needs scripts/server-import-e2e.sh');

test(`Import a real ${SOURCE} and roll it back, without the key or a password ever coming back`, async ({
    page,
    browser
}) => {
    test.setTimeout(300_000);
    const apiKey = readFileSync(KEY_FILE, 'utf8').trim();
    const adoptionBodies: Promise<string>[] = [];
    page.on('response', (response: Response) => {
        if (/\/Adoption\//i.test(new URL(response.url()).pathname)) {
            adoptionBodies.push(response.text().catch(() => ''));
        }
    });

    await signIn(page);
    await openDashboardRoute(page, 'server-import');
    await expect(
        page.getByRole('heading', { name: 'Import from Jellyfin or Plex' })
    ).toBeVisible({ timeout: 15_000 });

    await page.getByRole('button', { name: SOURCE, exact: true }).click();

    await expect(
        page.getByText(SOURCE === 'Plex' ? ':32400.' : ':8096.')
    ).toBeVisible();

    // A public address over plain http is refused by the server, and the wizard says why.
    await page
        .getByLabel(`${SOURCE} server address`)
        .fill('http://example.com');
    await page.getByLabel(KEY_LABEL).fill(apiKey);
    await page.getByRole('button', { name: `Read ${SOURCE}` }).click();
    await expect(
        page.locator('[data-refusal-code="source-url-https-required"]')
    ).toBeVisible();

    // Connect.
    await page.getByLabel(`${SOURCE} server address`).fill(SOURCE_URL);
    await page.getByLabel(KEY_LABEL).fill(apiKey);
    const started = page.waitForResponse(
        (r) =>
            /\/Adoption\/Sessions$/i.test(new URL(r.url()).pathname) &&
            r.request().method() === 'POST'
    );
    await page.getByRole('button', { name: `Read ${SOURCE}` }).click();
    expect((await started).status()).toBe(202);
    await expect(page).toHaveURL(
        /#\/dashboard\/server-import\/[0-9a-f-]{32,36}$/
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
    await expect(pair.getByLabel(`${SOURCE} folder`)).toHaveValue(
        SOURCE_FOLDER
    );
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
    await expect(page.locator('[data-apply-panel]')).toBeVisible();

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

    // Import: the member's account needs a password and gets one library.
    const newAccount = page.locator(`[data-new-account="${MEMBER}"]`);
    await newAccount
        .getByLabel('Password', { exact: true })
        .fill(MEMBER_PASSWORD);
    await newAccount.getByLabel('Confirm password').fill(MEMBER_PASSWORD);
    await newAccount.getByLabel(LIBRARY, { exact: true }).check();
    await page.getByRole('button', { name: 'Import', exact: true }).click();
    const applied = page.waitForResponse(
        (r) =>
            /\/Apply$/i.test(new URL(r.url()).pathname) &&
            r.request().method() === 'POST'
    );
    await page
        .getByRole('dialog')
        .getByRole('button', { name: 'Import', exact: true })
        .click();
    expect((await applied).status()).toBe(202);
    await expect(page).toHaveURL(/\/report$/);
    await expect(page.locator('[data-session-state="Applied"]')).toBeVisible({
        timeout: 120_000
    });
    await expect(page.locator('[data-total="Imported"] p').first()).toHaveText(
        '3'
    );
    for (const column of ['Conflict', 'Unmatched']) {
        await expect(
            page.locator(`[data-total="${column}"] p`).first()
        ).toHaveText('0');
    }

    // The member signs in with the password the administrator chose, and is no administrator.
    const member = await signInToApi(MEMBER, MEMBER_PASSWORD);
    // The password of the administrator only serves to choose another one.
    const changed = await member.api.post('/Users/Password', {
        params: { userId: member.userId },
        data: { CurrentPw: MEMBER_PASSWORD, NewPw: MEMBER_OWN_PASSWORD }
    });
    expect(changed.status()).toBe(204);
    const me = await member.api.get('/Users/Me');
    const policy = (await me.json()).Policy as {
        IsAdministrator: boolean;
        EnableAllFolders: boolean;
        EnabledFolders: string[];
    };
    expect(policy.IsAdministrator).toBe(false);
    expect(policy.EnableAllFolders).toBe(false);
    expect(policy.EnabledFolders).toHaveLength(1);

    // Player resume: Tesserafin offers the member the imported position, and the real player starts there.
    const resumeList = await member.api.get('/UserItems/Resume');
    expect(resumeList.ok()).toBe(true);
    const resumable = (
        (await resumeList.json()).Items as {
            Id: string;
            Name: string;
            UserData: { PlaybackPositionTicks: number };
        }[]
    ).filter((i) => i.Name.startsWith('Smoke Test Movie'));
    expect(resumable).toHaveLength(1);
    expect(resumable[0].UserData.PlaybackPositionTicks).toBe(RESUME_TICKS);
    const itemId = resumable[0].Id;

    const memberContext = await browser.newContext({ baseURL: BASE_URL });
    const player = await memberContext.newPage();
    await player.addInitScript(() => {
        document.addEventListener(
            'playing',
            (event) => {
                const w = window as unknown as { __firstPlayingAt?: number };
                w.__firstPlayingAt ??= (
                    event.target as HTMLMediaElement
                ).currentTime;
            },
            true
        );
    });
    await signIn(player, MEMBER, MEMBER_OWN_PASSWORD);
    await player.evaluate((id) => {
        window.location.hash = `#/details?id=${id}`;
    }, itemId);
    const resume = player
        .locator('[data-detail-section="mainDetailButtons"]')
        .getByRole('button', { name: /^Resume\b/ });
    await expect(
        resume,
        'the imported position surfaces a Resume control'
    ).toBeVisible({ timeout: 25_000 });
    await resume.focus();
    await player.keyboard.press('Enter');
    await expect
        .poll(
            () =>
                player.evaluate(
                    () =>
                        (window as unknown as { __firstPlayingAt?: number })
                            .__firstPlayingAt ?? null
                ),
            {
                timeout: 30_000,
                message: 'the player must start at the imported position'
            }
        )
        .toBeGreaterThanOrEqual(RESUME_TICKS / TICKS_PER_SECOND - 0.1);

    // Watching to the end changes the member's state: that record is theirs now, and rollback must keep it.
    await expect
        .poll(
            async () => {
                const data = await member.api.get(
                    `/UserItems/${itemId}/UserData`
                );
                return (await data.json()).PlaybackPositionTicks as number;
            },
            { timeout: 60_000, message: 'the player reports its progress' }
        )
        .not.toBe(RESUME_TICKS);
    await memberContext.close();
    await member.api.dispose();

    // Roll back: the admin's two records still hold what the import wrote and are restored; the member's
    // record changed in the player and is kept, and so is the account they used.
    await page.getByRole('button', { name: 'Roll back' }).click();
    await page
        .getByRole('dialog')
        .getByRole('button', { name: 'Roll back' })
        .click();
    await expect(page.locator('[data-session-state="RolledBack"]')).toBeVisible(
        { timeout: 120_000 }
    );
    await expect(
        page.locator('[data-total="RolledBack"] p').first()
    ).toHaveText('2');
    await expect(
        page.locator('[data-total="ChangedSinceImport"] p').first()
    ).toHaveText('1');
    await expect(
        page.locator(`[data-report-account="${MEMBER}"]`)
    ).toContainText('Account kept: it was used since the import');

    // The key and the password went to the server once and never came back in any adoption response.
    const bodies = await Promise.all(adoptionBodies);
    expect(bodies.length).toBeGreaterThan(3);
    expect(bodies.filter((b) => b.includes(apiKey))).toEqual([]);
    expect(bodies.filter((b) => b.includes(MEMBER_PASSWORD))).toEqual([]);
    await expect(page.getByLabel(KEY_LABEL)).toHaveCount(0);
});
