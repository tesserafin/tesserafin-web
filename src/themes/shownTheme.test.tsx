// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { ShownTheme } from './platform/contract';
import { officialTheme } from './registry';
import { drawTheme, showThemes, useShownTheme } from './shownTheme';

const root = document.documentElement;
const own = (id: string): ShownTheme => ({
    id: `own.${id}`,
    mode: 'dark',
    background: '#123456',
    css: `/* ${id} */`,
    packageCss: '/* blob: */',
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
    document.head.innerHTML =
        '<meta name="theme-color" /><style id="rf-theme"></style>';
    const bar = document.querySelector('meta')!;
    const style = document.querySelector('style')!;

    drawTheme(own('mine'));
    expect(root.dataset.rfTheme).toBe('own.mine');
    expect(root.dataset.rfMode).toBe('dark');
    expect(style.textContent).toBe('/* blob: */\n/* mine */');
    expect(bar.content).toBe('#123456');

    drawTheme(officialTheme('official.glass'));
    expect(root.dataset.rfSurfaceVariant).toBe('glass');
    expect(root.getAttribute('data-rf-navigation-group')).toBe('island');
    expect(root.getAttribute('data-rf-page-home-shelves-next-up-layout')).toBe(
        'row'
    );

    // Nothing stays of the theme before.
    drawTheme(officialTheme('official.edition:light'));
    expect(root.dataset.rfTheme).toBe('official.edition');
    expect(root.dataset.rfMode).toBe('light');
    expect(root.dataset.rfSurfaceVariant).toBe('opaque');
    expect(style.textContent).toBe('');
    expect(bar.content).toBe('#f4efe4');
});

describe('the theme of the next start', () => {
    const page = new DOMParser().parseFromString(
        readFileSync(resolve(__dirname, '../index.html'), 'utf8'),
        'text/html'
    );

    /** What a new page shows before the application, and what the application then starts with. */
    async function start() {
        for (const { name, value } of page.documentElement.attributes)
            root.setAttribute(name, value);
        document.head.innerHTML = page.head.innerHTML;
        new Function(page.querySelector('script')!.text)();
        const meta = (name: string) =>
            document.querySelector<HTMLMetaElement>(`meta[name="${name}"]`)!
                .content;

        vi.resetModules();
        const { useShownTheme: useTheme } = await import('./shownTheme');
        let theme: ShownTheme | undefined;
        const Probe = () => {
            theme = useTheme('app');
            return null;
        };
        const app = createRoot(document.createElement('div'));
        act(() => app.render(<Probe />));
        act(() => app.unmount());

        return {
            page: { id: root.dataset.rfTheme, mode: root.dataset.rfMode },
            bar: meta('theme-color'),
            controls: meta('color-scheme'),
            style: document.getElementById('rf-theme')!.textContent,
            theme
        };
    }

    it('is the default one on a new device', async () => {
        localStorage.clear();
        const first = await start();
        expect(first.page).toEqual({ id: 'official.classic', mode: 'dark' });
        expect(first.controls).toBe('dark');
        expect(first.theme).toMatchObject({
            ...first.page,
            background: first.bar
        });
    });

    it('is the last official one, as this build has it', async () => {
        show({ app: officialTheme('official.glass:light') });
        const next = await start();
        expect(next.page).toEqual({ id: 'official.glass', mode: 'light' });
        expect(next.bar).toBe('#eef2f8');
        expect(next.controls).toBe('light');
        expect(next.style).toBe('');
        expect(next.theme?.presentation?.surface?.variant).toBe('glass');
        // Kept by name: a later build shows its own version of it.
        expect(localStorage.getItem('tesserafin.theme')).not.toContain(
            'surface'
        );
    });

    it('follows the device, when the last one did', async () => {
        const device = (light: boolean) =>
            vi.stubGlobal('matchMedia', (query: string) => ({
                matches: light && query.includes('light'),
                addEventListener: vi.fn()
            }));
        device(false);
        show({ app: officialTheme('official.edition:auto') });
        // Night fell, or day came, while the application was closed.
        device(true);
        const next = await start();
        vi.unstubAllGlobals();
        expect(next.page).toEqual({ id: 'official.edition', mode: 'light' });
        expect(next.bar).toBe('#f4efe4');
        expect(next.controls).toBe('light');
        expect(next.theme).toMatchObject({
            mode: 'light',
            background: next.bar
        });
    });

    it("is someone's own, less the images and fonts of its package", async () => {
        const presentation = { surface: { variant: 'glass' } } as const;
        show({ app: { ...own('mine'), presentation } });
        const next = await start();
        expect(next.page).toEqual({ id: 'own.mine', mode: 'dark' });
        expect(next.bar).toBe('#123456');
        expect(next.style).toBe('/* mine */');
        expect(next.theme).toEqual({
            id: 'own.mine',
            mode: 'dark',
            background: '#123456',
            css: '/* mine */',
            presentation
        });
    });

    it.each(['{{{', 'null', '{"id":"official.gone","mode":"dark"}'])(
        'is the default one for the record %s',
        async (record) => {
            localStorage.setItem('tesserafin.theme', record);
            const { theme } = await start();
            expect(theme?.id).toBe('official.classic');
        }
    );

    it('is never the one of the dashboard', async () => {
        show({ app: officialTheme('official.cinema') });
        show({
            app: officialTheme('official.cinema'),
            dashboard: officialTheme('official.glass')
        });
        expect((await start()).page.id).toBe('official.cinema');
    });
});
