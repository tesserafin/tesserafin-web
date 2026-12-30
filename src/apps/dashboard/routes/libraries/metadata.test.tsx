// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { action, Component } from './metadata';

const { config, saveConfiguration, saveKeys } = vi.hoisted(() => ({
    config: {
        PreferredMetadataLanguage: 'fr',
        MetadataCountryCode: 'BE',
        EnableGroupingIntoCollections: false,
        EnableFolderView: true,
        ServerName: 'home'
    },
    saveConfiguration: vi.fn(),
    saveKeys: vi.fn()
}));
const loaded = (data: unknown) => ({ data, isPending: false, isError: false });

vi.mock('lib/globalize', () => ({
    default: { translate: (key: string) => key }
}));
vi.mock('hooks/useConfiguration', () => ({
    QUERY_KEY: 'Configuration',
    useConfiguration: () => loaded(config)
}));
vi.mock('hooks/useCultures', () => ({
    useCultures: () =>
        loaded([{ TwoLetterISOLanguageName: 'fr', DisplayName: 'French' }])
}));
vi.mock('apps/dashboard/features/libraries/api/useCountries', () => ({
    useCountries: () =>
        loaded([{ TwoLetterISORegionName: 'BE', DisplayName: 'Belgium' }])
}));
vi.mock('apps/dashboard/features/libraries/api/providerKeys', () => ({
    KEYED_PROVIDERS: [{ name: 'OMDb', setting: 'Omdb', site: '' }],
    PROVIDER_KEYS_QUERY_KEY: 'ProviderKeys',
    saveProviderKeys: (_api: unknown, form: FormData) =>
        saveKeys(form.get('Omdb')),
    useProviderKeyStates: () => loaded({ Omdb: false })
}));
vi.mock('components/Page', () => ({
    default: ({ children }: React.PropsWithChildren) => children
}));
vi.mock('lib/serverConnections', () => ({
    ServerConnections: { getTesserafinApi: () => ({}) }
}));
vi.mock('lib/tesserafin-sdk', () => ({
    getSystemApi: () => ({
        getConfiguration: async () => ({ data: config }),
        updateConfiguration: saveConfiguration
    })
}));

let container: HTMLDivElement;
let root: Root;

const field = (name: string) =>
    container.querySelector<HTMLInputElement>(`[name="${name}"]`)!;
const typeKey = (key: string) => {
    field('Omdb').value = key;
};
const click = (selector: string) =>
    act(async () => {
        container.querySelector<HTMLElement>(selector)?.click();
    });
const answer = (text: string) =>
    act(() =>
        vi.waitFor(() =>
            expect(
                container.querySelector('.MuiAlert-message')?.textContent
            ).toBe(text)
        )
    );

describe('the page of titles and images', () => {
    beforeEach(async () => {
        vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
        localStorage.clear();
        saveConfiguration.mockReset().mockResolvedValue({});
        saveKeys.mockReset().mockResolvedValue(undefined);
        container = document.createElement('div');
        document.body.append(container);
        root = createRoot(container);
        const router = createMemoryRouter([
            { path: '/', element: <Component />, action }
        ]);
        await act(async () => root.render(<RouterProvider router={router} />));
    });

    afterEach(() => {
        act(() => root.unmount());
        container.remove();
        vi.unstubAllGlobals();
    });

    it('saves the choices and the keys at once, and keeps the hidden choice', async () => {
        typeKey('0000beef');
        await click('[name="GroupIntoCollections"]');
        await click('button[type="submit"]');
        await answer('SettingsSaved');

        expect(saveConfiguration).toHaveBeenCalledWith({
            serverConfiguration: {
                ...config,
                EnableGroupingIntoCollections: true
            }
        });
        expect(saveKeys).toHaveBeenCalledWith('0000beef');
        expect(field('Omdb').value).toBe('');
    });

    it('shows the folder view in expert mode only', async () => {
        const shown = () =>
            getComputedStyle(
                field('FolderView').closest('.MuiFormControl-root')!
            ).display !== 'none';
        expect(shown()).toBe(false);

        localStorage.setItem('expertMode', 'true');
        await act(async () => {
            window.dispatchEvent(
                new StorageEvent('storage', { key: 'expertMode' })
            );
        });
        expect(shown()).toBe(true);
    });

    it('keeps what was typed when the server refuses, also after a first save', async () => {
        await click('button[type="submit"]');
        await answer('SettingsSaved');

        saveKeys.mockRejectedValue(new Error('refused'));
        typeKey('0000beef');
        await click('button[type="submit"]');
        await answer('MetadataImagesSaveError');

        expect(field('Omdb').value).toBe('0000beef');
    });
});
