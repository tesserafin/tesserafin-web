// @vitest-environment jsdom
import { MemoryRouter } from 'react-router-dom';
import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PROTECTED_ATTRIBUTE } from 'themes/platform/attributes';

import { loadDraft } from '../draftStorage';

import { previewed } from '../testing/preview';
import { ThemeStudio } from './ThemeStudio';

/**
 * RFC-0007 §7 in the Studio: the theme's CSS is checked as it is typed, reaches the preview scoped
 * to it, is saved with the draft, and the Studio itself stays out of reach of theme CSS.
 */

/*
 * The real module's import chain needs the app host; the shipped English dictionary stands in, so
 * the application text the fields show is the real one.
 */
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

const render = () =>
    act(() =>
        root.render(
            <MemoryRouter>
                <ThemeStudio />
            </MemoryRouter>
        )
    );

function clickButton(text: string) {
    const button = [...container.querySelectorAll('button')].find((candidate) =>
        candidate.textContent?.includes(text)
    );
    if (!button) throw new Error(`No button "${text}"`);
    act(() => button.click());
    return button;
}

/** Types into the CSS editor the way React listens for it. */
function typeCss(value: string) {
    const input = container.querySelector<HTMLTextAreaElement>(
        'textarea:not([aria-hidden])'
    );
    if (!input) throw new Error('No CSS editor');
    const setter = Object.getOwnPropertyDescriptor(
        HTMLTextAreaElement.prototype,
        'value'
    )?.set;
    act(() => {
        setter?.call(input, value);
        input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    act(() => {
        input.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
    });
}

const FLOW_TIMEOUT = 15_000;

describe('Theme Studio — Web source layer', () => {
    it(
        'marks the document protected while the Studio is open',
        () => {
            render();
            expect(
                document.documentElement.hasAttribute(PROTECTED_ATTRIBUTE)
            ).toBe(true);
            act(() => root.unmount());
            expect(
                document.documentElement.hasAttribute(PROTECTED_ATTRIBUTE)
            ).toBe(false);
            act(() => {
                root = createRoot(container);
            });
        },
        FLOW_TIMEOUT
    );

    it(
        'applies accepted CSS to the preview, and saves it with the draft',
        () => {
            render();
            clickButton('Copy Tesserafin Classic');
            typeCss('[data-rf-slot="media-card"] { border-radius: 0; }');
            expect(previewed(container)?.manifest.web?.css).toContain(
                'border-radius: 0'
            );
            expect(loadDraft()?.manifest.web).toEqual({
                css: '[data-rf-slot="media-card"] { border-radius: 0; }'
            });
        },
        FLOW_TIMEOUT
    );

    it(
        'shows why CSS is refused and keeps it out of the preview',
        () => {
            render();
            clickButton('Copy Tesserafin Classic');
            typeCss('.MuiButton-root { display: none; }');
            expect(container.textContent).toContain(
                'This CSS is not accepted yet'
            );
            expect(container.textContent).toContain(
                'classes and ids are internal'
            );
            expect(previewed(container)?.manifest.web).toBeUndefined();
        },
        FLOW_TIMEOUT
    );
});
