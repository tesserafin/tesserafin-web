/**
 * What the page shows for each kind of item, what it asks the server, and what each action does.
 *
 * The snapshot is the description: read its difference as a change of the page, and accept it with
 * `npx vitest run tests/itemDetails -u`.
 */
import { expect, it } from 'vitest';

import {
    actionButton,
    actionsOf,
    click,
    familiesOf,
    headingsOf,
    imagesOf,
    KINDS,
    linksOf,
    mountItem,
    requestsOf,
    selectorsOf
} from './support/harness';
import { calls } from './support/outside';

const block = (title: string, lines: string[]) =>
    lines.length ? [title, ...lines.map((line) => `  ${line}`)] : [];

it.each(KINDS)('the page of a %s', async (kind) => {
    const { view } = await mountItem(kind);
    const requests = requestsOf(calls);
    const page = [
        ...block(
            'sections',
            familiesOf(view).map(({ name, family }) =>
                family ? `${name} (${family})` : name
            )
        ),
        ...block('headings', headingsOf(view)),
        ...block('images', imagesOf(view)),
        ...block('selectors', selectorsOf(view)),
        ...block('links', linksOf(view)),
        ...block('requests', requests)
    ];

    const reads = requests.filter((read) => !read.startsWith('subscribe'));
    for (const name of actionsOf(view)) {
        const opened = await mountItem(kind);
        const button = actionButton(opened.view, name);
        const label =
            button.getAttribute('aria-label') ||
            button.title ||
            button.textContent;
        const before = calls.length;
        await click(button);

        const made = requestsOf(calls.slice(before));
        const readsAgain = reads.every((read) => made.includes(read));
        page.push(
            ...block(
                `${name} "${label}"`,
                readsAgain
                    ? made
                          .filter((call) => !reads.includes(call))
                          .concat('then the page reads everything again')
                    : made
            )
        );
    }

    expect(page.join('\n')).toMatchSnapshot();
});
