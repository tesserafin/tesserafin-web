/** A first run that goes wrong stays on its step, says so, and can be tried again. */
import { reply } from '../support/server';
import { expect, test } from '../support/test';
import {
    CHOSEN,
    LIBRARY_PAGE,
    NAME,
    PACKS_PAGE,
    USER_PAGE,
    createUser,
    openPacksStep,
    openUserStep,
    selectPack,
    serveFirstRun,
    submitPacks,
    submitUser
} from './support/steps';

const PACKS_ERROR = `${PACKS_PAGE} .wizardError`;

test('a failed account creation is never followed by a login attempt', async ({
    page,
    serve
}) => {
    const { server } = await serveFirstRun(serve);
    server.refuse('POST /Startup/User', 400);
    await openUserStep(page);
    await submitUser(page);

    const error = page.locator(`${USER_PAGE} .wizardError`);
    await expect(error).toBeVisible();
    await expect(error).not.toBeEmpty();
    expect(server.asked('POST /Startup/User')).toHaveLength(1);
    expect(server.asked('POST /Users/AuthenticateByName')).toEqual([]);
    expect(page.url()).toContain('/wizard/user');
});

test('a failed sign-in keeps the operator on the step, and a second try goes on', async ({
    page,
    serve
}) => {
    const { server } = await serveFirstRun(serve);
    const accept = server.refuse('POST /Users/AuthenticateByName', 401);
    await openUserStep(page);
    await submitUser(page);

    await expect(page.locator(`${USER_PAGE} .wizardError`)).toBeFocused();
    await expect(page.locator(`${USER_PAGE} #txtUsername`)).toHaveValue(NAME);
    for (const password of ['#txtManualPassword', '#txtPasswordConfirm'])
        await expect(page.locator(`${USER_PAGE} ${password}`)).toHaveValue('');
    expect(page.url()).toContain('/wizard/user');

    accept();
    await submitUser(page);
    await page.waitForURL(/#\/wizard\/library/, { timeout: 30_000 });
    // It renames the one first user: two answers, one account.
    expect(server.asked('POST /Startup/User')).toHaveLength(2);
});

test('packs that fail in part do not advance, and a second try creates none twice', async ({
    page,
    serve
}) => {
    const { server, names } = await serveFirstRun(serve);
    const accept = server.answer({
        'POST /ContentPacks': ({ body }) =>
            body.Name === 'Sport' ? reply(500) : undefined
    });
    await createUser(page);
    await openPacksStep(page);
    for (const name of ['Sport', 'Podcasts']) await selectPack(page, name);
    await submitPacks(page);

    await expect(page.locator(PACKS_ERROR)).toBeVisible();
    expect(page.url()).toContain('/wizard/packs');
    // What was created stays.
    expect(names().sort()).toEqual([...CHOSEN, 'Podcasts'].sort());

    accept();
    server.forget();
    await submitPacks(page);
    await page.waitForURL(/#\/wizard\/remoteaccess/, { timeout: 30_000 });
    expect(
        server.asked('POST /ContentPacks').map(({ body }) => body.Name)
    ).toEqual(['Sport']);
});

test('an arrangement that cannot be saved does not advance', async ({
    page,
    serve
}) => {
    const { server } = await serveFirstRun(serve);
    server.refuse('POST /Users/Configuration', 500);
    await createUser(page);
    await openPacksStep(page);
    await page.locator('#radioContentPackFirst').check();
    await submitPacks(page);

    await expect(page.locator(PACKS_ERROR)).toBeVisible();
    expect(page.url()).toContain('/wizard/packs');
});

test('a sign-in that the server cannot answer keeps the password', async ({
    page,
    serve
}) => {
    const { server } = await serveFirstRun(serve);
    const accept = server.refuse('POST /Users/AuthenticateByName', 503);
    await openUserStep(page);
    await submitUser(page);
    await expect(page.locator(`${USER_PAGE} .wizardError`)).toBeFocused();

    accept();
    await page.click(`${USER_PAGE} button[type="submit"]`);
    await page.waitForURL(/#\/wizard\/library/, { timeout: 30_000 });
});

test('a library that cannot be removed stays, and the step says so', async ({
    page,
    serve
}) => {
    const { server } = await serveFirstRun(serve);
    server.answer({
        'GET /Library/VirtualFolders': [{ Name: 'Films', Locations: ['/f'] }],
        'DELETE /Library/VirtualFolders': () => reply(500)
    });
    await createUser(page);
    const library = page.locator(LIBRARY_PAGE);
    await library.getByRole('button', { name: /Films/ }).click();
    await page.getByRole('dialog').getByRole('button').last().click();

    await expect(library.getByRole('alert')).toBeVisible();
    await expect(library.locator('.wizardLibraries')).toContainText('Films');
});

test('an answer given before is not undone by coming back to its step', async ({
    page,
    serve
}) => {
    const { server, administrator } = await serveFirstRun(serve);
    let allowed = true;
    server.answer({
        'GET /System/SetupReport': reply(503),
        'GET /System/Configuration/network': () => ({
            EnableRemoteAccess: allowed
        }),
        'POST /Startup/RemoteAccess': ({ body }) => {
            allowed = body.EnableRemoteAccess;
            return reply(204);
        }
    });
    await createUser(page);
    await openPacksStep(page);
    await page.locator('#radioContentPackFirst').check();
    await submitPacks(page);

    const box = page.locator('#chkRemoteAccess');
    const next = page.locator('#wizardRemoteaccessPage [type="submit"]');
    // Unknown is not checked either: there is nothing to undo before the server has answered.
    await expect(box).toBeChecked();
    await box.uncheck();
    await next.click();
    await page.waitForURL(/#\/wizard\/finish/);
    await page.goBack();
    await expect(box).not.toBeChecked();
    await page.goBack();
    await expect(page.locator('#radioContentPackFirst')).toBeChecked();
    await submitPacks(page);
    await next.click();
    await page.waitForURL(/#\/wizard\/finish/);

    expect(allowed).toBe(false);
    expect(administrator.configuration).toMatchObject({
        ContentPackBrowsingPreference: 'ContentPackFirst'
    });
});

test('remote access that cannot be read is shown as unknown, and left alone', async ({
    page,
    serve
}) => {
    const { server } = await serveFirstRun(serve);
    server.answer({
        'GET /System/SetupReport': reply(503),
        'GET /System/Configuration/network': reply(503)
    });
    await createUser(page);
    await openPacksStep(page);
    await submitPacks(page);
    await expect(page.locator('#chkRemoteAccess')).toBeChecked({
        indeterminate: true
    });
    await page.click('#wizardRemoteaccessPage [type="submit"]');
    await page.waitForURL(/#\/wizard\/finish/);
    expect(server.asked('POST /Startup/RemoteAccess')).toEqual([]);
});

test('a pack added twice is there once', async ({ page, serve }) => {
    const { names } = await serveFirstRun(serve);
    await createUser(page);
    await openPacksStep(page);
    for (const name of ['Opera', 'opera', 'sport']) {
        await page.fill('#txtCustomPackName', name);
        await page.click('.btnAddCustomPack');
    }
    await expect(
        page.locator('.wizardPackRow[data-custom="true"]')
    ).toHaveCount(1);
    await submitPacks(page);
    await page.waitForURL(/#\/wizard\/remoteaccess/);
    expect(names().sort()).toEqual([...CHOSEN, 'opera', 'sport']);
});
