import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { action, Component } from './index';

const { system, CONFIG } = vi.hoisted(() => ({
    system: { getConfiguration: vi.fn(), updateConfiguration: vi.fn() },
    CONFIG: {
        ServerName: 'Home',
        UICulture: 'fr',
        CachePath: '/cache',
        MetadataPath: '/metadata',
        EnableUpdateCheck: true,
        QuickConnectAvailable: false,
        EnableMetrics: true
    }
}));

const loaded = (data: unknown) => ({ data, isPending: false, isError: false });

vi.mock('lib/globalize', () => ({
    default: { translate: (key: string) => key }
}));
vi.mock('lib/serverConnections', () => ({
    ServerConnections: { getTesserafinApi: () => ({}) }
}));
vi.mock('lib/tesserafin-sdk', () => ({ getSystemApi: () => system }));
vi.mock('hooks/useConfiguration', () => ({
    QUERY_KEY: 'Configuration',
    useConfiguration: () => loaded(CONFIG)
}));
vi.mock('hooks/useSystemInfo', () => ({ QUERY_KEY: 'SystemInfo' }));
vi.mock('apps/dashboard/features/system/api/useServerUpdate', () => ({
    QUERY_KEY: 'ServerUpdate'
}));
vi.mock('apps/dashboard/features/settings/api/useLocalizationOptions', () => ({
    useLocalizationOptions: () =>
        loaded([
            { Name: 'English', Value: 'en-US' },
            { Name: 'Français', Value: 'fr' }
        ])
}));
vi.mock('utils/query/queryClient', () => ({
    queryClient: { invalidateQueries: () => Promise.resolve() }
}));
vi.mock('components/directorybrowser/directorybrowser', () => ({
    default: class {}
}));
vi.mock('components/Page', () => ({
    default: ({ children }: React.PropsWithChildren) => <div>{children}</div>
}));
vi.mock('components/loading/LoadingComponent', () => ({
    default: () => <div />
}));

let root: Root;

const field = (name: string) => {
    const input = document.querySelector<HTMLInputElement>(`[name="${name}"]`);
    if (!input) throw new Error(`${name} is not on the page`);
    return input;
};
const isShown = (name: string) => {
    for (
        let element: Element | null = field(name);
        element;
        element = element.parentElement
    ) {
        if (getComputedStyle(element).display === 'none') return false;
    }
    return true;
};
const save = () =>
    act(async () =>
        document
            .querySelector<HTMLButtonElement>('button[type="submit"]')
            ?.click()
    );
const waitForAlert = (text: string) =>
    act(() =>
        vi.waitFor(() => expect(document.body.textContent).toContain(text))
    );

describe('the general page', () => {
    beforeEach(() => {
        vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
        localStorage.clear();
        vi.clearAllMocks();
        system.getConfiguration.mockResolvedValue({ data: CONFIG });
        system.updateConfiguration.mockResolvedValue({});
        root = createRoot(
            document.body.appendChild(document.createElement('div'))
        );
    });

    afterEach(() => {
        act(() => root.unmount());
        document.body.replaceChildren();
        vi.unstubAllGlobals();
    });

    const show = () =>
        act(async () =>
            root.render(
                <RouterProvider
                    router={createMemoryRouter([
                        { path: '/', action, element: <Component /> }
                    ])}
                />
            )
        );

    const EXPERT_FIELDS = [
        'CachePath',
        'MetadataPath',
        'EnableUpdateCheck',
        'QuickConnectAvailable'
    ];

    it('asks for the name and the language, and keeps what it does not show', async () => {
        await show();
        expect(isShown('ServerName')).toBe(true);
        expect(isShown('UICulture')).toBe(true);
        expect(EXPERT_FIELDS.filter(isShown)).toEqual([]);

        await save();
        await waitForAlert('SettingsSaved');
        expect(system.updateConfiguration).toHaveBeenCalledWith({
            serverConfiguration: CONFIG
        });
    });

    it('shows the rest in expert mode', async () => {
        localStorage.setItem('expertMode', 'true');
        await show();
        expect(EXPERT_FIELDS.filter(isShown)).toEqual(EXPERT_FIELDS);
    });

    it('says so when the server refuses', async () => {
        system.updateConfiguration.mockRejectedValue(new Error('404'));
        await show();
        await save();
        await waitForAlert('GeneralSaveError');
    });
});
