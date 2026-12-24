// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it } from 'vitest';

import type { ShownTheme } from 'themes/platform/contract';
import { DEFAULT_PRESENTATION } from 'themes/platform/resolvePresentation';
import { officialTheme } from 'themes/registry';

import {
    PresentationProvider,
    usePresentation,
    useThemeText
} from './PresentationContext';

let container: HTMLDivElement;
let root: Root;

/** Renders what the components of a page would read, so a test can read it back. */
function Probe() {
    const shown = { presentation: usePresentation(), text: useThemeText() };
    return <output>{JSON.stringify(shown)}</output>;
}

const read = () => JSON.parse(container.querySelector('output')!.textContent!);

const show = (theme: Pick<ShownTheme, 'presentation' | 'text'>) =>
    act(() =>
        root.render(
            <PresentationProvider theme={theme}>
                <Probe />
            </PresentationProvider>
        )
    );

beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    act(() => {
        root = createRoot(container);
    });
});

afterEach(() => {
    act(() => root.unmount());
    container.remove();
});

it('gives the components what the theme says, and the defaults for the rest', () => {
    show({ presentation: { surface: { variant: 'glass' } } });
    const { presentation } = read();
    expect(presentation.surface.variant).toBe('glass');
    expect(presentation.mediaCard).toEqual(DEFAULT_PRESENTATION.mediaCard);
});

it('follows the theme while the page is open', () => {
    show(officialTheme('official.classic'));
    expect(read().presentation.surface.variant).toBe('opaque');
    show(officialTheme('official.glass'));
    expect(read().presentation.surface.variant).toBe('glass');
});

it('gives the words of the theme, and none for a theme without any', () => {
    const text = { 'home.nextUp.title': { fr: 'La suite' } };
    show({ text });
    expect(read().text).toEqual(text);
    show({});
    expect(read().text).toBeUndefined();
});

it('gives the defaults to a component outside of any provider', () => {
    act(() => root.render(<Probe />));
    expect(read()).toEqual({ presentation: DEFAULT_PRESENTATION });
});
