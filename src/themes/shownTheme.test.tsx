// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import type { ShownTheme } from './platform/contract';
import { officialTheme } from './registry';
import { drawTheme, showThemes, useShownTheme } from './shownTheme';

const root = document.documentElement;
const own = (id: string): ShownTheme => ({
    id: `own.${id}`,
    mode: 'dark',
    release: vi.fn()
});

function App() {
    const ids = [useShownTheme('app').id, useShownTheme('dashboard').id];
    return <output>{ids.join(' ')}</output>;
}

let container: HTMLDivElement;
let unmount: () => void;
const shown = () => container.textContent;
const show = (...[themes]: Parameters<typeof showThemes>) =>
    act(() => showThemes(themes));

beforeEach(() => {
    container = document.createElement('div');
    const app = createRoot(container);
    act(() => app.render(<App />));
    unmount = () => act(() => app.unmount());
});

afterEach(() => {
    unmount();
    showThemes({ app: officialTheme() });
});

it('gives the dashboard the theme of the application, unless it has its own', () => {
    expect(shown()).toBe('official.classic official.classic');
    show({ app: officialTheme('official.cinema') });
    expect(shown()).toBe('official.cinema official.cinema');
    show({
        app: officialTheme('official.cinema'),
        dashboard: officialTheme('official.glass')
    });
    expect(shown()).toBe('official.cinema official.glass');
});

it('releases a theme once neither place shows it', () => {
    const [first, second] = [own('first'), own('second')];
    show({ app: first });
    show({ app: second, dashboard: first });
    expect(first.release).not.toHaveBeenCalled();
    show({ app: second });
    expect(first.release).toHaveBeenCalledOnce();
    expect(second.release).not.toHaveBeenCalled();
});

it('renders nothing again for the themes already shown', () => {
    const render = vi.fn();
    const app = { app: officialTheme('official.glass') };
    show(app);
    const Counter = () => {
        render(useShownTheme('app'));
        return null;
    };
    const other = createRoot(document.createElement('div'));
    act(() => other.render(<Counter />));
    show({ ...app });
    expect(render).toHaveBeenCalledOnce();
    act(() => other.unmount());
});

it('draws a theme as the attributes and the style of the document', () => {
    const bar = document.createElement('meta');
    bar.name = 'theme-color';
    document.head.append(bar);

    drawTheme({
        ...own('mine'),
        css: ':root { --rf-color-background: #123456; }'
    });
    expect(root.dataset.rfTheme).toBe('own.mine');
    expect(root.dataset.rfMode).toBe('dark');
    expect(bar.content).toBe('#123456');

    drawTheme(officialTheme('official.glass'));
    expect(root.dataset.rfSurfaceVariant).toBe('glass');
    expect(root.getAttribute('data-rf-header-nav-style')).toBe('floating');
    expect(root.getAttribute('data-rf-page-home-shelves-next-up-layout')).toBe(
        'row'
    );

    // Nothing stays of the theme before.
    drawTheme(officialTheme('official.edition.light'));
    expect(root.dataset.rfTheme).toBe('official.edition');
    expect(root.dataset.rfMode).toBe('light');
    expect(root.dataset.rfSurfaceVariant).toBe('opaque');
    expect(document.querySelectorAll('#rf-theme')).toHaveLength(1);
    expect(document.getElementById('rf-theme')?.textContent).toBe('');
});
