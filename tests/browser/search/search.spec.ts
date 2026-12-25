/** The search: nothing goes blank between two letters, and one kind or one library at a time. */
import { expectAccessible } from '../support/axe';
import { type Answers, list } from '../support/server';
import { expect, test } from '../support/test';
import { MOVIES, viewAnswers } from '../support/views';

const work = (Id: string, Name: string, Type: string) => ({
    Id,
    Name,
    Type,
    ServerId: 'server-1',
    UserData: {}
});

const WORKS = [
    work('movie-a', 'The Alps', 'Movie'),
    work('movie-b', 'The Boat', 'Movie'),
    work('series-a', 'The Atlas', 'Series')
];

const table = (slow?: Promise<void>): Answers => ({
    'GET /Items': async ({ query, request }) => {
        const term = query('searchTerm')?.toLowerCase();
        const kinds = new URL(request.url()).searchParams.getAll(
            'includeItemTypes'
        );
        if (term === undefined) return list([WORKS[1]]);
        if (term === 'the b') await slow;
        return list(
            WORKS.filter(
                ({ Name, Type }) =>
                    kinds.includes(Type) && Name.toLowerCase().includes(term)
            )
        );
    },
    'GET /Artists': list([]),
    'GET /Persons': list([]),
    'GET /Studios': list([])
});

test('keeps what is shown until the answer to the next letters is here', async ({
    page,
    serve
}) => {
    let answer = () => {};
    const slow = new Promise<void>((resolve) => {
        answer = resolve;
    });
    await serve({ answers: [table(slow), viewAnswers(MOVIES)] });
    await page.goto('/#/search');
    const field = page.getByRole('searchbox', { name: 'Search' });
    const cards = page.locator('[data-rf-slot="media-card"]');
    // Something to begin with, and the place to write.
    await expect(cards).toHaveCount(1, { timeout: 45_000 });
    await expect(field).toBeFocused();

    await field.fill('the');
    await expect(cards).toHaveCount(3);
    await field.fill('the b');
    const results = page.locator('.rf-search__results');
    await expect(results).toHaveAttribute('aria-busy', 'true');
    await expect(cards).toHaveCount(3);
    answer();
    await expect(cards).toHaveCount(1);
    await expect(results).toHaveAttribute('aria-busy', 'false');

    await field.fill('nowhere');
    await expect(page.locator('[data-rf-slot="state-empty"]')).toContainText(
        'nowhere'
    );
    await page.getByRole('button', { name: 'Clear the search' }).click();
    await expect(field).toBeFocused();
    await expect(cards).toHaveCount(1);
});

test('shows one kind alone, and is found so when one comes back', async ({
    page,
    serve
}) => {
    await serve({ answers: [table(), viewAnswers(MOVIES)] });
    await page.goto('/#/search?query=the');
    const cards = page.locator('[data-rf-slot="media-card"]');
    await expect(cards).toHaveCount(3, { timeout: 45_000 });
    await expectAccessible(page);
    await page.getByRole('tab', { name: 'Shows' }).click();
    await expect(cards).toHaveCount(1);
    await expect(page).toHaveURL(/kind=Shows/);
    await page.reload();
    await expect(cards).toHaveCount(1, { timeout: 45_000 });
    await expect(page.getByRole('tab', { name: 'Shows' })).toHaveAttribute(
        'aria-selected',
        'true'
    );
    // A kind that has no answer to other letters does not hide the ones that have.
    await page.getByRole('searchbox').fill('the b');
    await expect(cards).toHaveText(/The Boat/);
});

test('says which library is searched, and leaves it', async ({
    page,
    serve
}) => {
    const server = await serve({ answers: [table(), viewAnswers(MOVIES)] });
    await page.goto(
        '/#/search?parentId=view-movies&collectionType=movies&query=the'
    );
    const scope = page.getByRole('button', {
        name: 'Movies: Search everywhere'
    });
    await expect(scope).toBeVisible({ timeout: 45_000 });
    const cards = page.locator('[data-rf-slot="media-card"]');
    await expect(cards).toHaveCount(2);
    const asked = server
        .asked('GET /Items')
        .filter(({ query }) => query('searchTerm') === 'the');
    expect(asked.map(({ query }) => query('parentId'))).toEqual([
        'view-movies'
    ]);
    await scope.click();
    await expect(cards).toHaveCount(3);
    await expect(page).toHaveURL(/#\/search\?query=the$/);
    await expect(page.getByRole('searchbox')).toBeFocused();
});

test('is written with a remote on a television', async ({ page, serve }) => {
    await serve({ layout: 'tv', answers: [table(), viewAnswers(MOVIES)] });
    await page.goto('/#/search');
    const key = (name: string) =>
        page.getByRole('button', { name, exact: true });
    await key('t').click({ timeout: 45_000 });
    for (const name of ['h', 'e', 'Space', 'b', 'c', 'Backspace'])
        await key(name).click();
    await expect(page.getByRole('searchbox')).toHaveValue('the b');
    // The cards of the last search stay until those of this one are there.
    const cards = page.locator('[data-rf-slot="media-card"]');
    await expect(cards).toHaveCount(1);
    await expect(cards).toHaveText(/The Boat/);
});
