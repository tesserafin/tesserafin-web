/** The first run: a user, their session, and the packs they start with. */
import { expect, test } from '../support/test';
import { tokenOf } from '../support/server';
import {
    CHOSEN,
    NAME,
    PACKS_PAGE,
    PASSWORD,
    addCustomPack,
    clearPacks,
    createUser,
    openPacksStep,
    renamePack,
    selectPack,
    serveFirstRun,
    submitPacks
} from './support/steps';

const ROWS = `${PACKS_PAGE} .wizardPackRow`;

test('the first administrator is created, signed in, and can seed packs', async ({
    page,
    serve
}) => {
    const { server } = await serveFirstRun(serve);
    await createUser(page);

    const [signIn] = server.asked('POST /Users/AuthenticateByName');
    expect(signIn.body).toMatchObject({ Username: NAME, Pw: PASSWORD });
    // The account first, then its session, each once.
    expect(
        server.requests
            .map((asked) => asked.toLowerCase())
            .filter((asked) => /^post .*user/.test(asked))
    ).toEqual(['post /startup/user', 'post /users/authenticatebyname']);

    await openPacksStep(page);
    await expect(page.locator(ROWS)).toHaveCount(11);
    await selectPack(page, 'Sport');
    await renamePack(page, 'Movies', 'Film night');
    await addCustomPack(page, 'Grandad’s tapes');
    await page.locator('#radioContentPackFirst').check();
    await submitPacks(page);
    await page.waitForURL(/#\/wizard\/remoteaccess/, { timeout: 30_000 });

    // One that is for a media fills itself; one that was typed is for anything.
    expect(server.asked('POST /ContentPacks').map(({ body }) => body)).toEqual(
        expect.arrayContaining([
            { Name: 'Music', Media: 'Music', FillsItself: true },
            { Name: 'Sport', Media: 'Any', FillsItself: false },
            { Name: 'Film night', Media: 'Movies', FillsItself: true },
            { Name: 'Grandad’s tapes', Media: 'Any', FillsItself: false }
        ])
    );
    expect(server.asked('POST /ContentPacks')).toHaveLength(CHOSEN.length + 2);
    // The arrangement is saved, with the rest of the configuration.
    expect(
        server.asked('POST /Users/Configuration').at(-1)?.body
    ).toMatchObject({
        PlayDefaultAudioTrack: true,
        ContentPackBrowsingPreference: 'ContentPackFirst'
    });
    // Nothing is scanned, and no item goes into a pack.
    for (const asked of server.requests)
        expect(asked).not.toMatch(
            /refresh|scheduledtasks|library\/media|items\/[^/]+\/contentpacks|contentpacks\/[^/]+\/items/i
        );
});

test('the password is never stored, and the token stays out of the page', async ({
    page,
    serve
}) => {
    const { administrator } = await serveFirstRun(serve);
    await createUser(page);

    const stored = await page.evaluate(() =>
        JSON.stringify([
            { ...localStorage },
            { ...sessionStorage },
            document.cookie
        ])
    );
    const token = tokenOf(administrator);
    expect(stored).toContain(token);
    expect(stored).not.toContain(PASSWORD);
    for (const shown of [page.url(), await page.content()]) {
        expect(shown).not.toContain(PASSWORD);
        expect(shown).not.toContain(token);
    }
});

test('selecting nothing creates no pack and changes no setting', async ({
    page,
    serve
}) => {
    const { server } = await serveFirstRun(serve);
    await createUser(page);
    await openPacksStep(page);
    await expect(page.locator(`${ROWS} :checked`)).toHaveCount(CHOSEN.length);
    await clearPacks(page);
    await expect(
        page.locator(`${PACKS_PAGE} .wizardPacksNoneSelected`)
    ).toBeVisible();

    await submitPacks(page);
    await page.waitForURL(/#\/wizard\/remoteaccess/, { timeout: 30_000 });
    expect(server.asked('POST /ContentPacks')).toEqual([]);
    expect(server.asked('POST /Users/Configuration')).toEqual([]);
});
