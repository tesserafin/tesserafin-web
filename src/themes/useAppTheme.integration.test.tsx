// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { EventType } from 'constants/eventType';
import Events from 'utils/events';

import { useAppTheme } from './useAppTheme';

function Harness() {
    return <span>{useAppTheme()}</span>;
}

let container: HTMLDivElement;
let root: Root;

const html = document.documentElement;
const change = (id: string) =>
    act(async () => {
        Events.trigger(document, EventType.THEME_CHANGE, [id]);
    });
const mount = () =>
    act(async () => {
        root.render(<Harness />);
    });

beforeEach(() => {
    container = document.body.appendChild(document.createElement('div'));
    root = createRoot(container);
});

afterEach(() => {
    act(() => root.unmount());
    container.remove();
    for (const name of ['data-rf-theme', 'data-rf-mode']) {
        html.removeAttribute(name);
    }
    vi.unstubAllGlobals();
});

describe('useAppTheme()', () => {
    it('shows the default theme until another is asked for', async () => {
        await mount();
        expect(container.textContent).toBe('official.classic');
        expect(html.dataset).toMatchObject({
            rfTheme: 'official.classic',
            rfMode: 'dark'
        });

        await change('official.vibrant');
        expect(container.textContent).toBe('official.vibrant');
        expect(html.dataset).toMatchObject({
            rfTheme: 'official.vibrant',
            rfMode: 'light'
        });
    });

    it('names the tokens of a light entry after the theme it belongs to', async () => {
        await mount();
        await change('official.glass.light');
        expect(html.dataset).toMatchObject({
            rfTheme: 'official.glass',
            rfMode: 'light'
        });
    });

    it('shows the default theme for an id this build does not have', async () => {
        await mount();
        await change('official.removed-in-a-later-build');
        expect(container.textContent).toBe('official.classic');
        expect(html.dataset.rfTheme).toBe('official.classic');
    });

    it('stops listening to the system once Glass is left', async () => {
        const listening: string[] = [];
        vi.stubGlobal('matchMedia', (media: string) => ({
            matches: false,
            media,
            addEventListener: () => listening.push(media),
            removeEventListener: () =>
                listening.splice(listening.indexOf(media), 1)
        }));
        await mount();
        await change('official.glass');
        expect(listening).not.toHaveLength(0);

        await change('official.classic');
        expect(listening).toHaveLength(0);
        expect(html.dataset.rfProfile).toBeUndefined();
        expect(html.style.cssText).toBe('');
    });
});
