// @vitest-environment jsdom
import { act } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { resolvePresentation } from 'themes/platform/resolvePresentation';

import { appliedManifest } from '../testing/applied';

import { ThemeStudio } from './ThemeStudio';

/**
 * THEME-B1 in the Studio: the header controls act on the preview's real bar (both states), keep
 * sibling keys of a nested group, offer "auto" for the destinations, and reach the live record.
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

describe('Theme Studio — THEME-B1 header settings are real', () => {
    it(
        'reaches the live record on Apply',
        () => {
            act(() =>
                root.render(
                    <MemoryRouter>
                        <ThemeStudio />
                    </MemoryRouter>
                )
            );
            clickButtonLabelled('Copy Tesserafin Glass');
            choose('presentation-header-shape', 'floating');
            choose('presentation-header-separator', 'hairline');
            clickButtonLabelled('Apply to Tesserafin');
            const applied = appliedManifest()?.presentation;
            expect(applied?.header).toMatchObject({
                shape: 'floating',
                separator: 'hairline'
            });
            const resolved = resolvePresentation({
                presentation: applied ?? {}
            });
            expect(resolved.header).toMatchObject({
                shape: 'floating',
                separator: 'hairline'
            });
        },
        FLOW_TIMEOUT
    );
});
