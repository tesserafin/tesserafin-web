// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { changeTheme } from './themeTransition';

const root = document.documentElement;
let lessMotion = false;
let end: () => void;
const start = vi.fn((update: () => Promise<void>) => ({
    ready: Promise.resolve(update()),
    finished: new Promise<void>((resolve) => {
        end = resolve;
    })
}));

beforeEach(() => {
    lessMotion = false;
    start.mockClear();
    document.body.innerHTML = '';
    Object.assign(document, {
        startViewTransition: start,
        fonts: { ready: Promise.resolve() }
    });
    vi.stubGlobal('matchMedia', () => ({ matches: lessMotion }));
});

afterEach(() => vi.unstubAllGlobals());

it('draws the next theme behind a picture of the last one', async () => {
    const draw = vi.fn();
    changeTheme(draw);
    expect(start).toHaveBeenCalledOnce();
    expect(draw).toHaveBeenCalledOnce();
    expect(root.hasAttribute('data-rf-changing-theme')).toBe(true);

    end();
    await vi.waitFor(() =>
        expect(root.hasAttribute('data-rf-changing-theme')).toBe(false)
    );
});

it.each([
    [
        'for a person who asked for less motion',
        () => {
            lessMotion = true;
        }
    ],
    [
        'under the splash',
        () => {
            document.body.innerHTML = '<div data-rf-slot="splash"></div>';
        }
    ],
    [
        'where the browser cannot',
        () => {
            Object.assign(document, { startViewTransition: undefined });
        }
    ]
])('draws it at once %s', (_, given) => {
    given();
    const draw = vi.fn();
    changeTheme(draw);
    expect(draw).toHaveBeenCalledOnce();
    expect(start).not.toHaveBeenCalled();
});
