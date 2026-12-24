/** A first run that goes wrong stays on its step, says so, and can be tried again. */
import { reply } from '../support/server';
import { expect, test } from '../support/test';
import {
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

const PACKS_ERROR = `${PACKS_PAGE} .wizardPacksError`;

test('a failed account creation is never followed by a login attempt', async ({
    page,
    serve
}) => {
    const { server } = await serveFirstRun(serve);
    server.refuse('POST /Startup/User', 400);
    await openUserStep(page);
    await submitUser(page);

    const error = page.locator(`${USER_PAGE} .wizardUserError`);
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

    await expect(page.locator(`${USER_PAGE} .wizardUserError`)).toBeFocused();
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
    for (const name of ['Music', 'Sport', 'Podcasts'])
        await selectPack(page, name);
    await submitPacks(page);

    await expect(page.locator(PACKS_ERROR)).toBeVisible();
    expect(page.url()).toContain('/wizard/packs');
    // What was created stays.
    expect(names().sort()).toEqual(['Music', 'Podcasts']);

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
    await submitPacks(page);

    await expect(page.locator(PACKS_ERROR)).toBeVisible();
    expect(page.url()).toContain('/wizard/packs');
});
