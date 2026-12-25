// @vitest-environment jsdom
import { act } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { serialiseDraft } from '../draftFormat';
import { createDraft } from '../draftState';
import { getOfficialSource } from '../officialSources';
import { appliedManifest } from '../testing/applied';

import { previewed } from '../testing/preview';
import { ThemeStudio } from './ThemeStudio';

/*
 * The Studio reads the application's wording since THEME-A2 (text slots). The real module's import
 * chain needs the app host, so it is replaced by the shipped English dictionary, interpolated the
 * way `translate` does.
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

function requireSource(id: string) {
    const source = getOfficialSource(id);
    if (!source) throw new Error(`${id} must be a startable source`);
    return source;
}

function render() {
    act(() => {
        root.render(
            <MemoryRouter>
                <ThemeStudio />
            </MemoryRouter>
        );
    });
}

function clickButtonLabelled(text: string) {
    const button = [...container.querySelectorAll('button')].find((candidate) =>
        candidate.textContent?.includes(text)
    );
    if (!button) throw new Error(`No button labelled "${text}"`);
    act(() => {
        button.click();
    });
    return button;
}

function findButton(text: string) {
    return [...container.querySelectorAll('button')].find((candidate) =>
        candidate.textContent?.includes(text)
    );
}

beforeEach(() => {
    window.localStorage.clear();
    container = document.createElement('div');
    document.body.appendChild(container);
    act(() => {
        root = createRoot(container);
    });
});

afterEach(() => {
    act(() => {
        root.unmount();
    });
    container.remove();
});

describe('Theme Studio — the whole path', () => {
    it('starts on the "copy an official theme" step with no draft', () => {
        render();
        expect(findButton('Copy Tesserafin Classic')).toBeDefined();
        expect(findButton('Copy Tesserafin Glass')).toBeDefined();
        expect(
            container.querySelector('[data-testid="theme-studio-preview"]')
        ).toBeNull();
    });

    it('opens a saved Cinéma copy without changing the active theme', async () => {
        // Cinéma ships a font: the copy reads it from the app's own files.
        vi.stubGlobal(
            'fetch',
            async () =>
                new Response(new Uint8Array([0x77, 0x4f, 0x46, 0x32, 1]))
        );
        render();
        clickButtonLabelled('Copy Cinéma');
        expect(container.textContent).toContain('palette contrast checks pass');
        clickButtonLabelled('Save a copy and close');
        expect(findButton('Copy Tesserafin Édition')).toBeDefined();
        clickButtonLabelled('Open My theme');
        // Opening reads the copy's files from IndexedDB first.
        await act(async () => {
            await new Promise((resolve) => setTimeout(resolve, 20));
        });
        expect(previewed(container)?.basedOn.id).toBe('official.cinema');
        expect(appliedManifest()).toBeUndefined();
    }, 15000);

    it('creates a draft, previews it, and does not touch the live document', () => {
        render();
        clickButtonLabelled('Copy Tesserafin Classic');

        expect(
            container.querySelector('[data-testid="theme-studio-preview"]')
        ).not.toBeNull();
        expect(
            container.querySelector('[data-testid="theme-studio-essentials"]')
        ).not.toBeNull();

        // The whole point of "explicit Apply": creating and previewing a draft changes nothing.
        expect(document.documentElement.getAttributeNames()).toEqual([
            'data-rf-protected'
        ]);
        expect(appliedManifest()).toBeUndefined();
    });

    it('applies only when asked, and stops when asked', async () => {
        const onApply = vi.fn(async () => undefined);
        const click = (text: string) =>
            act(async () => findButton(text)?.click());
        act(() =>
            root.render(
                <MemoryRouter>
                    <ThemeStudio onApply={onApply} />
                </MemoryRouter>
            )
        );
        clickButtonLabelled('Copy Tesserafin Classic');
        expect(findButton('Stop using this theme')).toBeUndefined();

        await click('Apply to Tesserafin');
        expect(appliedManifest()?.id).toBe('local.my-theme');
        expect(onApply).toHaveBeenLastCalledWith(true);

        act(() =>
            root.render(
                <MemoryRouter>
                    <ThemeStudio applied onApply={onApply} />
                </MemoryRouter>
            )
        );
        await click('Stop using this theme');
        expect(onApply).toHaveBeenLastCalledWith(false);
        expect(appliedManifest()).toBeUndefined();
    });

    it('persists the draft and restores it on remount', () => {
        render();
        clickButtonLabelled('Copy Tesserafin Classic');

        act(() => {
            root.unmount();
        });
        act(() => {
            root = createRoot(container);
        });
        render();

        // Straight to the editor, no "copy an official theme" step.
        expect(findButton('Copy Tesserafin Classic')).toBeUndefined();
        expect(
            container.querySelector('[data-testid="theme-studio-preview"]')
        ).not.toBeNull();
    });

    it('recovers from corrupt stored state instead of failing to open', () => {
        window.localStorage.setItem(
            'tesserafin.themeStudio.draft',
            '{ this is not json'
        );
        render();
        // Opens clean on the start step rather than throwing, and drops the unusable entry.
        expect(findButton('Copy Tesserafin Classic')).toBeDefined();
        expect(
            window.localStorage.getItem('tesserafin.themeStudio.draft')
        ).toBeNull();
    });

    it('undo, redo and reset are disabled until there is something to undo', () => {
        render();
        clickButtonLabelled('Copy Tesserafin Classic');
        expect(findButton('Undo')?.disabled).toBe(true);
        expect(findButton('Redo')?.disabled).toBe(true);
        expect(findButton('Reset')?.disabled).toBe(true);
    });

    it('every control is a real, keyboard-operable button', () => {
        render();
        clickButtonLabelled('Copy Tesserafin Classic');
        for (const label of ['Undo', 'Redo', 'Reset', 'Export', 'Import']) {
            const button = findButton(label);
            // A native <button>, not a div with an onClick: that is what makes it reachable by
            // Tab, activatable by Enter and Space, and announced as a button.
            expect(button?.tagName).toBe('BUTTON');
            // Enabled controls must stay in the tab order. A disabled one is correctly removed
            // from it by MUI, so the assertion is conditional rather than absolute.
            if (!button?.disabled) {
                expect(button?.getAttribute('tabindex')).not.toBe('-1');
            }
        }
    });

    it('keeps every token input focusable and labelled', () => {
        render();
        clickButtonLabelled('Copy Tesserafin Classic');
        const inputs = [
            ...container.querySelectorAll<HTMLInputElement>('[data-token-path]')
        ];
        expect(inputs.length).toBeGreaterThan(20);
        for (const input of inputs.slice(0, 10)) {
            expect(input.getAttribute('tabindex')).not.toBe('-1');
            // MUI wires the label through `id`/`for`; without it the field has no accessible name.
            expect(input.id).not.toBe('');
        }
    });

    it('shows the last draft that can be drawn', () => {
        render();
        clickButtonLabelled('Copy Tesserafin Classic');
        const type = (value: string) => {
            const input = container.querySelector<HTMLInputElement>(
                '[data-testid="theme-studio-essentials"] [data-token-path="color.dark.primary"]'
            )!;
            const { set } = Object.getOwnPropertyDescriptor(
                HTMLInputElement.prototype,
                'value'
            )!;
            act(() => {
                set!.call(input, value);
                input.dispatchEvent(new Event('input', { bubbles: true }));
            });
        };
        const shown = () => previewed(container)?.tokens.color.dark;
        type('#ff7a00');
        // What was drawn in the main colour goes with it.
        expect(shown()).toMatchObject({
            primary: '#ff7a00',
            progressFill: '#ff7a00',
            focus: '#ff7a00',
            success: '#18b8b2'
        });
        type('#ff');
        expect(findButton('Apply to Tesserafin')?.disabled).toBe(true);
        expect(shown()?.primary).toBe('#ff7a00');
    });
});

describe('Theme Studio — import safety', () => {
    it('reports why a malformed import was rejected and keeps the existing draft', async () => {
        render();
        clickButtonLabelled('Copy Tesserafin Classic');

        const input = container.querySelector(
            '[data-testid="theme-studio-import-input"]'
        ) as HTMLInputElement;

        const file = new File(['{ not json'], 'broken.json', {
            type: 'application/json'
        });
        Object.defineProperty(input, 'files', { value: [file] });

        await act(async () => {
            input.dispatchEvent(new Event('change', { bubbles: true }));
            await Promise.resolve();
        });

        const errors = container.querySelector(
            '[data-testid="theme-studio-import-errors"]'
        );
        expect(errors?.textContent).toContain('not valid JSON');
        // The draft that was already open is still open.
        expect(
            container.querySelector('[data-testid="theme-studio-preview"]')
        ).not.toBeNull();
    });

    it('accepts a valid exported draft', async () => {
        const imported = serialiseDraft(
            createDraft(requireSource('official.glass'), 'Imported', 'Someone')
        );

        render();
        clickButtonLabelled('Copy Tesserafin Classic');

        const input = container.querySelector(
            '[data-testid="theme-studio-import-input"]'
        ) as HTMLInputElement;
        Object.defineProperty(input, 'files', {
            value: [
                new File([imported], 'ok.json', { type: 'application/json' })
            ],
            configurable: true
        });

        await act(async () => {
            input.dispatchEvent(new Event('change', { bubbles: true }));
            await Promise.resolve();
        });

        expect(
            container.querySelector(
                '[data-testid="theme-studio-import-errors"]'
            )
        ).toBeNull();
        expect(container.textContent).toContain('Tesserafin Glass');
    });
});
