/** Where the content packs are in the navigation, by what the server knows of the user. */
import { type User, VIEWER } from '../support/server';
import { expect, test } from '../support/test';
import {
    PACKS,
    destinations,
    navigationReady,
    openHome,
    serveShell,
    testArrangement
} from './support/navigation';

const packsFirst: User = {
    ...VIEWER,
    configuration: { ContentPackBrowsingPreference: 'ContentPackFirst' }
};

testArrangement('desktop');

for (const [name, configuration] of [
    ['no arrangement', {}],
    ['an unknown one', { ContentPackBrowsingPreference: 'NotOfThisVersion' }]
] as const)
    test(`${name} leaves the packs at the end of the navigation`, async ({
        page,
        serve
    }) => {
        await serveShell(serve, { user: { ...VIEWER, configuration } });
        await openHome(page);
        const names = await destinations(page);
        expect(names).toEqual(expect.arrayContaining(['Movies', 'Music']));
        expect(names.at(-1)).toBe(PACKS);
    });

test('an arrangement changed on another device is there at the next start', async ({
    page,
    serve
}) => {
    const server = await serveShell(serve, { user: packsFirst });
    await openHome(page);
    expect((await destinations(page))[0]).toBe(PACKS);
    await expect(
        page.getByRole('link', { name: PACKS, exact: true })
    ).toHaveAttribute('href', /contentpacks$/);

    server.users[0].configuration = {};
    await page.reload();
    await navigationReady(page);
    expect((await destinations(page)).at(-1)).toBe(PACKS);
});

test('the arrangement of one user does not reach another', async ({
    page,
    serve
}) => {
    const other: User = { id: 'user-b', name: 'Other viewer' };
    const server = await serveShell(serve, { users: [packsFirst, other] });
    await openHome(page);
    expect((await destinations(page))[0]).toBe(PACKS);

    await server.signIn(other);
    await page.reload();
    await navigationReady(page);
    const names = await destinations(page);
    expect(names).toContain('Movies');
    expect(names[0]).not.toBe(PACKS);
});
