import { beforeEach, describe, expect, it, vi } from 'vitest';

const plugins = vi.hoisted(() => ({
    getPluginConfiguration: vi.fn(),
    updatePluginConfiguration: vi.fn()
}));

vi.mock('lib/tesserafin-sdk', () => ({ getPluginApi: () => plugins }));
vi.mock('hooks/useApi', () => ({ useApi: vi.fn() }));

import type { TesserafinApi } from 'lib/tesserafin-sdk';
import { fetchProviderKeyStates, saveProviderKeys } from './providerKeys';

const api = {} as TesserafinApi;
const OMDB = 'a628c0da-fac5-4c7e-9d1a-7134223f14c8';

function form(values: Record<string, string>) {
    const data = new FormData();
    for (const [name, value] of Object.entries(values)) data.set(name, value);
    return data;
}

describe('provider keys', () => {
    beforeEach(() => {
        vi.resetAllMocks();
        plugins.getPluginConfiguration.mockImplementation(
            async ({ pluginId }) => ({
                data:
                    pluginId === OMDB
                        ? { OmdbApiKey: 'stored-key', CastAndCrew: true }
                        : {}
            })
        );
    });

    it('reports which keys are stored without giving them out', async () => {
        const states = await fetchProviderKeyStates(api);

        expect(states).toEqual({
            TmdbApiKey: false,
            OmdbApiKey: true,
            AudioDbApiKey: false
        });
    });

    it('leaves every stored key alone when nothing is typed', async () => {
        await saveProviderKeys(
            api,
            form({ TmdbApiKey: '', OmdbApiKey: '  ', AudioDbApiKey: '' })
        );

        expect(plugins.updatePluginConfiguration).not.toHaveBeenCalled();
    });

    it.each([
        ['stores a typed key', { OmdbApiKey: ' new-key ' }, 'new-key'],
        ['removes a ticked key', { RemoveOmdbApiKey: 'on' }, '']
    ])('%s and keeps the other settings', async (_, values, stored) => {
        await saveProviderKeys(api, form(values));

        expect(plugins.updatePluginConfiguration.mock.calls).toEqual([
            [
                { pluginId: OMDB },
                { data: { OmdbApiKey: stored, CastAndCrew: true } }
            ]
        ]);
    });
});
