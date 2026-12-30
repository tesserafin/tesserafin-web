import type { Page } from '@playwright/test';

import { expect, test } from '../support/test';
import { signIn } from './support/b2';
import { openDashboardRoute, waitAuthenticatedOk } from './support/calls';
import { withApi } from './support/server';

/**
 * The library pages of the dashboard (cards, rename and removal, display, metadata and NFO settings),
 * against a real server: every call reaches it authenticated and succeeds.
 */

/** Creates an empty library (no folder, no scan) as the administrator. */
const createEmptyLibrary = (name: string) =>
    withApi(async ({ api }) => {
        const created = await api.post('/Library/VirtualFolders', {
            params: { name, collectionType: 'movies', refreshLibrary: 'false' },
            data: { LibraryOptions: {} }
        });
        expect(created.status(), 'empty library creation').toBeLessThan(300);
    });

const libraryCard = (page: Page, name: string) =>
    page.locator('.MuiCard-root').filter({ hasText: name });

test.describe('dashboard libraries', () => {
    test.beforeEach(async ({ page }) => {
        await signIn(page);
    });

    test('libraries: list, rename and remove a library', async ({ page }) => {
        const stamp = Date.now();
        const name = `step3-lib-${stamp}`;
        const renamed = `step3-lib-renamed-${stamp}`;
        await createEmptyLibrary(name);

        const listed = waitAuthenticatedOk(
            page,
            /\/Library\/VirtualFolders$/i,
            'GET'
        );
        await openDashboardRoute(page, 'libraries');
        await listed;
        const card = libraryCard(page, name);
        await expect(card).toHaveCount(1, { timeout: 15_000 });

        await card.getByRole('button').last().click();
        await page.getByRole('menuitem', { name: 'Rename' }).click();
        const dialog = page.getByRole('dialog');
        await dialog.getByRole('textbox').fill(renamed);
        const renameCall = waitAuthenticatedOk(
            page,
            /\/Library\/VirtualFolders\/Name$/i,
            'POST'
        );
        await dialog.getByRole('button', { name: 'Rename' }).click();
        await renameCall;
        const renamedCard = libraryCard(page, renamed);
        await expect(renamedCard).toHaveCount(1, { timeout: 15_000 });

        await renamedCard.getByRole('button').last().click();
        await page.getByRole('menuitem', { name: 'Remove' }).click();
        const removeCall = waitAuthenticatedOk(
            page,
            /\/Library\/VirtualFolders$/i,
            'DELETE'
        );
        await page
            .getByRole('dialog')
            .getByRole('button', { name: 'Delete' })
            .click();
        await removeCall;
        await expect(renamedCard).toHaveCount(0, { timeout: 15_000 });
    });

    test('libraries: one save writes the folders and the options of a library', async ({
        page
    }) => {
        const name = `step3-dialog-${Date.now()}`;
        await openDashboardRoute(page, 'libraries');
        await page.getByRole('button', { name: 'Add Media Library' }).click();
        const dialog = page.getByRole('dialog');
        await dialog.getByLabel('Name').fill(name);
        const addFolder = async (path: string) => {
            await dialog.locator('.btnAddFolder').click();
            await dialog.locator('#txtFolderPath').fill(path);
            await dialog.getByRole('button', { name: 'Open' }).click();
            await dialog
                .getByRole('button', { name: 'Choose this folder' })
                .click();
        };
        // Two folders that every Linux has, and that hold no media.
        await addFolder('/srv');
        const created = waitAuthenticatedOk(
            page,
            /\/Library\/VirtualFolders$/i,
            'POST'
        );
        await dialog.getByRole('button', { name: 'Add', exact: true }).click();
        await created;

        const card = libraryCard(page, name);
        await card.getByRole('button').last().click();
        await page.getByRole('menuitem', { name: 'Manage library' }).click();
        await expect(dialog.locator('.libraryFolders')).toHaveText(/\/srv/);
        await addFolder('/opt');
        await dialog.getByRole('button', { name: /Remove.*\/srv/ }).click();
        await dialog
            .getByLabel('Language of titles and descriptions')
            .selectOption('fr');
        await dialog.getByLabel('Preview images on the timeline').uncheck();
        const saved = waitAuthenticatedOk(
            page,
            /\/Library\/VirtualFolders\/LibraryOptions$/i,
            'POST'
        );
        await dialog.getByRole('button', { name: 'Save' }).click();
        await saved;
        await expect(dialog).toHaveCount(0);

        await withApi(async ({ api }) => {
            const libraries = (await (
                await api.get('/Library/VirtualFolders')
            ).json()) as {
                Name: string;
                Locations: string[];
                LibraryOptions: Record<string, unknown>;
            }[];
            const library = libraries.find((entry) => entry.Name === name);
            expect(library?.Locations).toEqual(['/opt']);
            expect(library?.LibraryOptions).toMatchObject({
                CreatePreviews: false,
                PreferredMetadataLanguage: 'fr',
                UseOnlineSources: true
            });
            await api.delete('/Library/VirtualFolders', { params: { name } });
        });
    });

    test('metadata settings: countries and cultures load, Save writes the configuration', async ({
        page
    }) => {
        const countries = waitAuthenticatedOk(
            page,
            /\/Localization\/Countries$/i,
            'GET'
        );
        const cultures = waitAuthenticatedOk(
            page,
            /\/Localization\/Cultures$/i,
            'GET'
        );
        await openDashboardRoute(page, 'libraries/metadata');
        await Promise.all([countries, cultures]);
        const saved = waitAuthenticatedOk(
            page,
            /\/System\/Configuration$/i,
            'POST'
        );
        await page
            .locator('#metadataImagesConfigurationPage')
            .getByRole('button', { name: 'Save' })
            .click();
        await saved;
    });

    test('metadata providers: a key is stored, never shown again, and removed', async ({
        page
    }) => {
        await openDashboardRoute(page, 'libraries/providers');
        const form = page.locator('#metadataProvidersPage');
        const key = form.getByLabel('OMDb API key');
        await key.fill('0000beef');
        await form.getByRole('button', { name: 'Save' }).click();

        const remove = form.getByLabel('Remove the OMDb key');
        await expect(remove).toBeVisible({ timeout: 15_000 });
        await expect(key).toHaveValue('');

        await remove.check();
        await form.getByRole('button', { name: 'Save' }).click();
        await expect(remove).toHaveCount(0);
    });

    test('NFO settings: Save writes the xbmcmetadata configuration', async ({
        page
    }) => {
        await openDashboardRoute(page, 'libraries/nfo');
        const save = page
            .locator('#metadataNfoPage')
            .getByRole('button', { name: 'Save' });
        await expect(save).toBeVisible({ timeout: 15_000 });
        const saved = waitAuthenticatedOk(
            page,
            /\/System\/Configuration\/xbmcmetadata$/i,
            'POST'
        );
        await save.click();
        await saved;
    });

    test('display settings: Save writes the server and metadata configuration', async ({
        page
    }) => {
        await openDashboardRoute(page, 'libraries/display');
        const save = page
            .locator('#libraryDisplayPage')
            .getByRole('button', { name: 'Save' });
        await expect(save).toBeVisible({ timeout: 15_000 });
        const server = waitAuthenticatedOk(
            page,
            /\/System\/Configuration$/i,
            'POST'
        );
        const metadata = waitAuthenticatedOk(
            page,
            /\/System\/Configuration\/metadata$/i,
            'POST'
        );
        await save.click();
        await Promise.all([server, metadata]);
    });
});
