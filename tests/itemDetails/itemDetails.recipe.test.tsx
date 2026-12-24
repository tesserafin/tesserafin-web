/**
 * A theme chooses which families of sections the Item Details page shows, and in which order.
 * It changes nothing else: not what the page asks the server, not its actions, not its fixed parts.
 */
import { describe, expect, it } from 'vitest';

import type {
    ItemDetailsSection,
    ThemePresentation
} from '../../src/themes/platform/contract';
import { DEFAULT_PRESENTATION } from '../../src/themes/platform/resolvePresentation';
import classic from '../../tesserafin-design/themes/classic/theme.json';
import glass from '../../tesserafin-design/themes/glass/theme.json';
import {
    actionsOf,
    familiesOf,
    KINDS,
    type MountOptions,
    mountItem,
    requestsOf
} from './support/harness';
import { calls } from './support/outside';

const SECTIONS = DEFAULT_PRESENTATION.page.itemDetails.sections;

const showing = (sections: ItemDetailsSection[]): ThemePresentation => ({
    page: { itemDetails: { sections } }
});

const THEMES: Record<string, ThemePresentation> = {
    'Tesserafin Classic': classic.presentation as ThemePresentation,
    'Frosted Glass': glass.presentation as ThemePresentation,
    'every family, backwards': showing([...SECTIONS].reverse()),
    'neither cast nor related': showing(
        SECTIONS.filter((family) => family !== 'cast' && family !== 'related')
    )
};

async function pageOf(kind: string, options?: MountOptions) {
    const { view } = await mountItem(kind, options);
    return {
        sections: familiesOf(view),
        headings: Object.fromEntries(
            [
                ...view.querySelectorAll<HTMLElement>('[data-detail-heading]')
            ].map(({ dataset, textContent }) => [
                dataset.detailHeading,
                textContent
            ])
        ),
        actions: actionsOf(view),
        requests: requestsOf(calls)
    };
}

const namesOf = ({ sections }: Awaited<ReturnType<typeof pageOf>>) =>
    sections.map(({ name }) => name);

describe.each(KINDS)('the page of a %s', (kind) => {
    it('is the one of Classic when no theme is applied', async () => {
        const presentation = THEMES['Tesserafin Classic'];
        expect(await pageOf(kind, { presentation })).toEqual(
            await pageOf(kind)
        );
    });

    it('follows the theme in its sections, and in nothing else', async () => {
        const plain = await pageOf(kind);
        const sectionsOf = (family?: string) =>
            plain.sections.filter((section) => section.family === family);

        for (const [theme, presentation] of Object.entries(THEMES)) {
            const families = presentation.page?.itemDetails
                ?.sections as ItemDetailsSection[];
            const sections = [
                ...sectionsOf(undefined),
                ...families.flatMap((family) => sectionsOf(family))
            ];
            const headings = Object.fromEntries(
                Object.entries(plain.headings).filter(([owner]) =>
                    sections.some(({ name }) => name === owner)
                )
            );
            expect(await pageOf(kind, { presentation }), theme).toEqual({
                ...plain,
                sections,
                headings
            });
        }
    });
});

it('no theme brings the recording controls to a user who may not record', async () => {
    const user = { Policy: { EnableLiveTvManagement: false } };
    for (const [theme, presentation] of Object.entries(THEMES)) {
        const allowed = await pageOf('program', { presentation });
        expect(namesOf(allowed), theme).toContain('recordingFields');
        const refused = await pageOf('program', { presentation, user });
        expect(namesOf(refused), theme).not.toContain('recordingFields');
    }
});

it('the page follows the theme applied in the Theme Studio, less what is wrong in it', async () => {
    localStorage.setItem(
        'tesserafin.themeStudio.appliedPresentation',
        JSON.stringify({
            page: {
                itemDetails: {
                    hero: 42,
                    sections: ['cast', 'mainDetailButtons', 'overview', 'cast']
                }
            }
        })
    );
    expect(namesOf(await pageOf('movie', { fromStorage: true }))).toEqual([
        'nameContainer',
        'mainDetailButtons',
        'trackSelections',
        'castCollapsible',
        'guestCastCollapsible',
        'tagline',
        'overview'
    ]);
});
