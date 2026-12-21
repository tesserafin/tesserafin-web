/**
 * RFC-0010 S3 + S4: the Jellyfin import wizard, Connect → Map → Review → Import → Roll back,
 * against a real Tesserafin
 * (server ci/serve-e2e.sh) and a real Jellyfin that indexes the same films under another folder.
 * Run through scripts/jellyfin-import-e2e.sh, which starts Jellyfin and sets the variables below;
 * skipped anywhere else.
 */
import { readFileSync } from 'node:fs';

import { expect, type Page, type Response, test } from '@playwright/test';

import { AUTH_HEADER, BASE_URL, signIn, USER } from './support/b2';

const JELLYFIN_URL = process.env.JELLYFIN_IMPORT_E2E_URL ?? '';
const KEY_FILE = process.env.JELLYFIN_IMPORT_E2E_KEY_FILE ?? '';
const SOURCE_FOLDER = process.env.JELLYFIN_IMPORT_E2E_SOURCE_FOLDER ?? '';
const TARGET_FOLDER = process.env.JELLYFIN_IMPORT_E2E_TARGET_FOLDER ?? '';
const MEMBER = process.env.JELLYFIN_IMPORT_E2E_MEMBER ?? '';
const MEMBER_PASSWORD = 'e2e-member-password-7f3a';
const LIBRARY = process.env.JELLYFIN_IMPORT_E2E_LIBRARY ?? '';
const RESUME_TICKS = 10_000_000; // the script seeds the member at 1 s on Jellyfin
const TICKS_PER_SECOND = 10_000_000;

/** The member signs in through the login form, as a person would. */
const signInAs = async (page: Page, user: string, password: string) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    const loginName = page.locator('#txtManualName:visible');
    const manual = page.getByRole('button', { name: 'Manual Login' });
    await expect(loginName.or(manual).first()).toBeVisible({ timeout: 25_000 });
    if (!(await loginName.isVisible())) await manual.click();
    await loginName.fill(user);
    await page.locator('#txtManualPassword:visible').fill(password);
    const accepted = page.waitForResponse(
        (r) => /\/users\/authenticatebyname/i.test(r.url()) && r.status() < 400
    );
    await page.locator('button[type="submit"]:visible').first().click();
    await accepted;
    await page.waitForURL('**/#/home**', { timeout: 25_000 });
};

test.skip(!JELLYFIN_URL || !KEY_FILE, 'needs scripts/jellyfin-import-e2e.sh');

const openRoute = (page: Page, route: string) =>
    page.evaluate((hash) => {
        window.location.hash = hash;
    }, `#/dashboard/${route}`);

test('Import a real Jellyfin and roll it back, without the key or a password ever coming back', async ({
    page,
    request,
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

    await page.screenshot({
        path: 'test-results/jellyfin-import-review.png',
        fullPage: true
    });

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
    const memberSignIn = await request.post(
        `${BASE_URL}/Users/AuthenticateByName`,
        {
            headers: { Authorization: AUTH_HEADER },
            data: { Username: MEMBER, Pw: MEMBER_PASSWORD }
        }
    );
    expect(memberSignIn.ok()).toBe(true);
    const policy = (await memberSignIn.json()).User.Policy as {
        IsAdministrator: boolean;
        EnableAllFolders: boolean;
        EnabledFolders: string[];
    };
    expect(policy.IsAdministrator).toBe(false);
    expect(policy.EnableAllFolders).toBe(false);
    expect(policy.EnabledFolders).toHaveLength(1);

    // Player resume: Tesserafin offers the member the imported position, and the real player starts there.
    const memberAuth = `${AUTH_HEADER}, Token="${(await memberSignIn.json()).AccessToken as string}"`;
    const resumeList = await request.get(`${BASE_URL}/UserItems/Resume`, {
        headers: { Authorization: memberAuth }
    });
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
    await signInAs(player, MEMBER, MEMBER_PASSWORD);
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
                const data = await request.get(
                    `${BASE_URL}/UserItems/${itemId}/UserData`,
                    {
                        headers: { Authorization: memberAuth }
                    }
                );
                return (await data.json()).PlaybackPositionTicks as number;
            },
            { timeout: 60_000, message: 'the player reports its progress' }
        )
        .not.toBe(RESUME_TICKS);
    await memberContext.close();
    await page.screenshot({
        path: 'test-results/jellyfin-import-report.png',
        fullPage: true
    });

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
    await expect(page.getByLabel('Jellyfin API key')).toHaveCount(0);
});
