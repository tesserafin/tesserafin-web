import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react-dom/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useDisplaySettings } from './useDisplaySettings';

const mocks = vi.hoisted(() => ({
    api: {} as { client?: unknown; user?: { Id: string } },
    setUserInfo: vi.fn(() => Promise.resolve())
}));

vi.mock('hooks/useApi', () => ({ useApi: () => mocks.api }));
vi.mock('hooks/useThemes', () => ({ useThemes: () => ({}) }));
vi.mock('hooks/useUserTheme', () => ({ FALLBACK_THEME_ID: 'classic' }));
vi.mock('components/apphost', () => ({ appHost: { supports: () => false } }));
vi.mock('components/layoutManager', () => ({
    default: { getSavedLayout: () => '' }
}));
vi.mock('scripts/themeManager', () => ({ default: {} }));
vi.mock('lib/serverConnections', () => ({ ServerConnections: {} }));
vi.mock('scripts/settings/userSettings', () => {
    // Every setting reads as unset.
    const known: Record<string, unknown> = {
        setUserInfo: mocks.setUserInfo,
        themes: undefined
    };
    return {
        currentSettings: new Proxy(known, {
            get: (target, name: string) =>
                name in target ? target[name] : () => undefined
        }),
        UserSettings: class {}
    };
});

let root: Root;
let seen: Array<ReturnType<typeof useDisplaySettings>>;

const Probe = () => {
    seen.push(useDisplaySettings({ userId: 'me' }));
    return null;
};

/** Renders with the given signed-in user, always a new object, and lets the loading settle. */
const renderAs = async (id: string) => {
    mocks.api = { ...mocks.api, user: { Id: id } };
    await act(async () => {
        root.render(<Probe />);
    });
};

describe('useDisplaySettings', () => {
    beforeEach(async () => {
        seen = [];
        mocks.api = { client: {} };
        mocks.setUserInfo.mockClear();
        root = createRoot(document.createElement('div'));
        await renderAs('me');
    });

    afterEach(() => {
        act(() => root.unmount());
    });

    it('loads the settings once', () => {
        expect(seen.at(-1)?.loading).toBe(false);
        expect(seen.at(-1)?.displaySettings?.theme).toBe('classic');
        expect(mocks.setUserInfo).toHaveBeenCalledTimes(1);
    });

    it('stays loaded when a save publishes the same user again', async () => {
        seen = [];

        await renderAs('me');

        expect(seen.length).toBeGreaterThan(0);
        expect(seen.some(({ loading }) => loading)).toBe(false);
        expect(mocks.setUserInfo).toHaveBeenCalledTimes(1);
    });
});
