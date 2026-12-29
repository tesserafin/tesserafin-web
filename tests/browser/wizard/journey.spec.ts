/** The first run from one end to the other: a library, the key of the posters, and the health screen. */
import { expectAccessible } from '../support/axe';
import { reply } from '../support/server';
import { expect, test } from '../support/test';
import {
    FINISH_PAGE,
    LIBRARY_PAGE,
    PACKS_PAGE,
    POSTERS_PAGE,
    createUser,
    serveFirstRun
} from './support/steps';

const DISKS: Record<string, string[]> = {
    '/': ['media'],
    '/media': ['films', 'series'],
    '/media/films': []
};
const folder = (Path: string) => ({
    Name: Path.split('/').at(-1) || Path,
    Path,
    Type: 'Directory'
});

const next = (page: string) => `${page} button[type="submit"]`;

test('a library is added, the key is tried on the spot, and the server says what works', async ({
    page,
    serve
}) => {
    const { server } = await serveFirstRun(serve);
    const libraries: { Name: string; Locations: string[] }[] = [];
    let key = '';
    let films = 'Missing';
    server.answer({
        'GET /Library/VirtualFolders': () => libraries,
        'GET /Environment/Drives': [folder('/')],
        'GET /Environment/DirectoryContents': ({ query }) =>
            (DISKS[query('path') ?? ''] ?? []).map((name) =>
                folder(`${query('path')}/${name}`.replace('//', '/'))
            ),
        'GET /Libraries/AvailableOptions': {
            MetadataSavers: [{ Name: 'Nfo', DefaultEnabled: false }],
            TypeOptions: [
                {
                    Type: 'Movie',
                    MetadataFetchers: [
                        { Name: 'TheMovieDb', DefaultEnabled: true },
                        { Name: 'OMDb', DefaultEnabled: false }
                    ]
                }
            ]
        },
        'POST /Library/VirtualFolders': ({ query, body }) => {
            libraries.push({
                Name: query('name') ?? '',
                Locations: body.LibraryOptions.PathInfos.map(
                    ({ Path }: { Path: string }) => Path
                )
            });
            return reply(204);
        },
        'GET /MetadataProviders/Settings': () => ({ Tmdb: { ApiKey: key } }),
        'POST /MetadataProviders/Tmdb/CheckKey': ({ body }) => ({
            State: body.ApiKey === 'good' ? 'Accepted' : 'Refused'
        }),
        'POST /MetadataProviders/Settings': ({ body }) => {
            key = body.Tmdb.ApiKey;
            return reply(204);
        },
        'POST /Startup/RemoteAccess': () => reply(204),
        'GET /System/SetupReport': () => ({
            Folders: [
                { Library: 'Movies', Path: '/media/films', State: films }
            ],
            Posters: 'Accepted',
            VideoConversion: {
                Backend: 'none',
                Reason: 'NoApplicableBackend',
                Failed: []
            },
            Backups: { Path: '/data/backups', State: 'Ready' }
        }),
        'POST /Startup/Complete': () => reply(204)
    });
    await createUser(page);

    await page.click('#addLibrary');
    const dialog = page.getByRole('dialog');
    await expect(dialog.locator('#txtLibraryName')).toHaveValue('Movies');
    await expect(dialog.locator('button[type="submit"]')).toBeDisabled();
    await expectAccessible(page);
    await dialog.locator('.btnAddFolder').click();
    for (const name of ['/', 'media', 'films'])
        await dialog.getByRole('button', { name, exact: true }).click();
    await expect(dialog.locator('#txtFolderPath')).toHaveValue('/media/films');
    await expectAccessible(page);
    await dialog.getByRole('button', { name: 'Choose this folder' }).click();
    await dialog.locator('button[type="submit"]').click();
    await expect(page.locator('.wizardLibraries')).toContainText(
        '/media/films'
    );
    const [created] = server.asked('POST /Library/VirtualFolders');
    expect(created.query('collectionType')).toBe('movies');
    expect(created.query('refreshLibrary')).toBe('false');
    expect(created.body.LibraryOptions).toMatchObject({
        PathInfos: [{ Path: '/media/films' }],
        MetadataSavers: [],
        TypeOptions: [
            {
                Type: 'Movie',
                MetadataFetchers: ['TheMovieDb'],
                MetadataFetcherOrder: ['TheMovieDb', 'OMDb']
            }
        ]
    });
    await page.click(next(LIBRARY_PAGE));

    // A key that is refused is not stored, and the step stays.
    await page.fill('#txtTmdbKey', 'bad');
    await page.click(next(POSTERS_PAGE));
    await expect(page.locator(`${POSTERS_PAGE} .wizardError`)).toBeFocused();
    await expectAccessible(page);
    expect(key).toBe('');
    await page.fill('#txtTmdbKey', ' good ');
    await page.click(next(POSTERS_PAGE));
    await page.click(next(PACKS_PAGE));
    expect(key).toBe('good');
    await page.click(next('#wizardRemoteaccessPage'));

    // What is wrong leads to the step that mends it.
    const health = page.locator(`${FINISH_PAGE} .wizardHealth li`);
    await expect(health).toHaveCount(4);
    await expect(health.first()).toContainText('does not find this folder');
    await expect(health.nth(2)).toContainText('no graphics chip');
    // This browser runs on the server's machine: the other devices need another address than its own.
    await expect(
        page.getByRole('img', { name: 'QR code of http://192.168.1.20:8096' })
    ).toBeVisible();
    await expectAccessible(page);
    await health.first().getByRole('button').click();
    await expect(page.locator(LIBRARY_PAGE)).toBeVisible();
    await page.goto('/#/wizard/finish');
    films = 'Readable';
    await page.getByRole('button', { name: 'Check again' }).click();
    await expect(health.first()).toContainText('can read this folder');

    await page.click(next(FINISH_PAGE));
    await expect
        .poll(() => server.asked('POST /Startup/Complete'))
        .toHaveLength(1);
});
