/** The first run of a server, up to its two steps with fields: the first user, and the packs. */
import type { Page } from '@playwright/test';

import { type Packs, packAnswers } from '../../support/packs';
import { type ServerOptions, type User, reply } from '../../support/server';
import type { Serve } from '../../support/test';

export const PACKS_PAGE = '#wizardPacksPage';
export const USER_PAGE = '#wizardUserPage';
export const LIBRARY_PAGE = '#wizardLibraryPage';
export const POSTERS_PAGE = '#wizardPostersPage';
export const FINISH_PAGE = '#wizardFinishPage';
export const NAME = 'household-admin';
export const PASSWORD = 'wizard-Pässwörd-✓';

/** A server that waits for its first run. Its administrator may not manage packs, and makes some anyway. */
export async function serveFirstRun(serve: Serve, options: ServerOptions = {}) {
    const administrator: User = {
        id: 'user-a',
        name: 'root',
        policy: { IsAdministrator: true, EnableContentPackManagement: false },
        configuration: { PlayDefaultAudioTrack: true }
    };
    const mine: Packs = { packs: [], memberships: {} };
    const server = await serve({
        ...options,
        users: [administrator],
        signedIn: false,
        ready: false,
        answers: [
            packAnswers(mine),
            {
                'GET /Startup/Configuration': {
                    ServerName: 'Fixture',
                    UICulture: 'en-US',
                    MetadataCountryCode: 'US',
                    PreferredMetadataLanguage: 'en'
                },
                // The name only: a server never sends a password back.
                'GET /Startup/User': () => ({ Name: administrator.name }),
                'POST /Startup/User': ({ body }) => {
                    administrator.name = body.Name;
                    return reply(204);
                },
                'GET /Library/VirtualFolders': [],
                'GET /MetadataProviders/Settings': { Tmdb: {} },
                'GET /System/Configuration/network': {
                    EnableRemoteAccess: true
                }
            }
        ]
    });
    return {
        server,
        administrator,
        names: () => mine.packs.map(({ Name }) => Name)
    };
}

export async function openUserStep(page: Page): Promise<void> {
    await page.goto('/#/wizard/user');
    await page.waitForSelector(USER_PAGE, { timeout: 45_000 });
}

/** Fills the user step in and submits it. */
export async function submitUser(page: Page): Promise<void> {
    await page.fill(`${USER_PAGE} #txtUsername`, NAME);
    await page.fill(`${USER_PAGE} #txtManualPassword`, PASSWORD);
    await page.fill(`${USER_PAGE} #txtPasswordConfirm`, PASSWORD);
    await page.click(`${USER_PAGE} button[type="submit"]`);
}

/** Creates the first user, whose session opens the library step. */
export async function createUser(page: Page): Promise<void> {
    await openUserStep(page);
    await submitUser(page);
    await page.waitForURL(/#\/wizard\/library/, { timeout: 30_000 });
    // The address changes before the page does.
    await page.waitForSelector(LIBRARY_PAGE);
}

/** From the library step, by its button and that of the posters, without a library or a key. */
export async function openPacksStep(page: Page): Promise<void> {
    await page.locator(`${LIBRARY_PAGE} button[type="submit"]`).click();
    await page.locator(`${POSTERS_PAGE} button[type="submit"]`).click();
    await page.waitForSelector(`${PACKS_PAGE} .wizardPackRow`, {
        timeout: 45_000
    });
}

/**
 * The row of a pack, by the name it was built with. The value of its field is a property, not an
 * attribute, and changes when the pack is renamed.
 */
const packRow = (page: Page, name: string) =>
    page.locator(`${PACKS_PAGE} .wizardPackRow[data-pack="${name}"]`);

/** Those that the step chooses: one for each media, which fills itself. */
export const CHOSEN = ['Books', 'Movies', 'Music', 'Photos', 'Series'];

export async function selectPack(page: Page, name: string): Promise<void> {
    await packRow(page, name).getByRole('checkbox').check();
}

export async function renamePack(
    page: Page,
    from: string,
    to: string
): Promise<void> {
    await packRow(page, from).getByRole('textbox').fill(to);
}

export async function addCustomPack(page: Page, name: string): Promise<void> {
    await page.fill(`${PACKS_PAGE} #txtCustomPackName`, name);
    await page.click(`${PACKS_PAGE} .btnAddCustomPack`);
    await page.waitForSelector(
        `${PACKS_PAGE} .wizardPackRow[data-custom="true"] input[type="text"]`,
        { timeout: 10_000 }
    );
}

/** Leaves only what a test chooses itself. */
export async function clearPacks(page: Page): Promise<void> {
    for (const name of CHOSEN)
        await packRow(page, name).getByRole('checkbox').uncheck();
}

export const submitPacks = (page: Page) =>
    page.click(`${PACKS_PAGE} button[type="submit"]`);
