// @vitest-environment jsdom
import { act } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { resolvePresentation } from 'themes/platform/resolvePresentation';

import { appliedManifest } from '../testing/applied';

import { SECTIONS } from '../sections';
import { previewFrame } from '../testing/preview';
import { TARGETS } from './ComponentPicker';
import { ThemeStudio } from './ThemeStudio';

/**
 * THEME-B2 in the Studio: layout, action labels and overlap act on the preview's bar —
 * drawn by the same `HeaderRow` and action buttons as the product — and survive Apply.
 */

/* The real module's import chain needs the app host; the English dictionary stands in. */
// A picture of the home page is for the browser.
vi.mock('apps/modern/features/appearance/components/ThemeFrame', () => ({
    ThemeFrame: () => null
}));
vi.mock('apps/modern/features/home/components/HomeComposition', () => ({
    default: () => null
}));
vi.mock('lib/globalize', async () => {
    const dictionary = (await import('../../../../../strings/en-us.json'))
        .default as Record<string, string>;
    const translate = (key: string, ...args: unknown[]) =>
        args.reduce<string>(
            (text, value, index) =>
                text.split(`{${index}}`).join(String(value)),
            dictionary[key] ?? key
        );
    const api = {
        translate,
        getCurrentLocale: () => 'en-us',
        translateWithLocale: (key: string, ...args: unknown[]) => ({
            text: translate(key, ...args),
            lang: 'en-us'
        })
    };
    return { ...api, default: api };
});

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
    window.localStorage.clear();
    container = document.createElement('div');
    document.body.appendChild(container);
    act(() => {
        root = createRoot(container);
    });
});

afterEach(() => {
    act(() => root.unmount());
    container.remove();
    window.localStorage.clear();
});

/** Flows drive the whole Studio through real MUI selects: an explicit budget under suite load. */
const FLOW_TIMEOUT = 15_000;

const render = () =>
    act(() =>
        root.render(
            <MemoryRouter>
                <ThemeStudio />
            </MemoryRouter>
        )
    );

function clickButtonLabelled(text: string) {
    const button = [...container.querySelectorAll('button')].find((candidate) =>
        candidate.textContent?.includes(text)
    );
    if (!button) throw new Error(`No button labelled "${text}"`);
    act(() => button.click());
}

/** Picks `value` in the list called `name`, as a person would. */
function choose(name: string, value: string) {
    const select = container.querySelector<HTMLSelectElement>(
        `select[name="${name}"]`
    );
    if (!select) throw new Error(`No list called "${name}"`);
    act(() => {
        select.value = value;
        select.dispatchEvent(new Event('change', { bubbles: true }));
    });
}

describe('Theme Studio — THEME-B2 header settings are real', () => {
    it(
        'reaches the live record on Apply, siblings kept',
        () => {
            act(() =>
                root.render(
                    <MemoryRouter>
                        <ThemeStudio />
                    </MemoryRouter>
                )
            );
            clickButtonLabelled('Copy Tesserafin Glass');
            choose('presentation-header-actions-labels', 'iconsAndLabels');
            choose('presentation-header-layout', 'centered');
            choose('presentation-header-overlap', 'hero');
            choose('presentation-header-anchor', 'sticky');
            choose('presentation-header-search', 'field');
            clickButtonLabelled('Apply to Tesserafin');
            const applied = appliedManifest()?.presentation;
            expect(applied?.header).toMatchObject({
                anchor: 'sticky',
                search: 'field',
                actions: { labels: 'iconsAndLabels' },
                layout: 'centered',
                overlap: 'hero'
            });
            const resolved = resolvePresentation({
                presentation: applied ?? {}
            });
            expect(resolved.header).toMatchObject({
                layout: 'centered',
                overlap: 'hero',
                actions: { labels: 'iconsAndLabels' }
            });
        },
        FLOW_TIMEOUT
    );
});

describe('Theme Studio component selection', () => {
    it(
        'opens the settings of what one points at, and changes nothing',
        () => {
            render();
            clickButtonLabelled('Copy Tesserafin Classic');
            const frame = previewFrame(container)!;
            const page = document.implementation.createHTMLDocument();
            Object.defineProperty(frame, 'contentDocument', { value: page });
            page.body.innerHTML = `
                <header class="MuiAppBar-root"><nav data-rf-slot="nav"><a>Films</a></nav><i></i></header>
                <div data-rf-slot="item-details"><h1 data-rf-slot="title"><b>Name</b></h1>
                <div data-rf-slot="media-grid"><a data-rf-slot="media-card"><u>Card</u></a></div><p></p></div>`;
            act(() => frame.dispatchEvent(new Event('load')));
            const followed = vi.fn();
            page.body.addEventListener('click', followed);

            const pick = (selector: string, section: string) => {
                clickButtonLabelled('Pick component');
                act(() => page.querySelector<HTMLElement>(selector)?.click());
                expect(
                    document.activeElement?.getAttribute('data-studio-settings')
                ).toBe(section);
                clickButtonLabelled('Back to preview');
                expect(document.activeElement?.textContent).toContain(
                    'Pick component'
                );
            };
            pick('nav a', 'navigation');
            pick('header i', 'header');
            pick('h1 b', 'title');
            pick('u', 'mediaCard');
            pick('[data-rf-slot="media-grid"]', 'grid');
            pick('p', 'page.itemDetails');
            expect(followed).not.toHaveBeenCalled();
            // Nothing stays of it once something was chosen.
            page.querySelector('u')?.dispatchEvent(
                new MouseEvent('click', { bubbles: true })
            );
            expect(followed).toHaveBeenCalledOnce();
            expect(appliedManifest()).toBeUndefined();
        },
        FLOW_TIMEOUT
    );

    it('names parts of the form that exist, by what a page has', () => {
        for (const section of Object.keys(TARGETS))
            expect(SECTIONS.has(section), section).toBe(true);
    });
});
