import { beforeEach, describe, expect, it, vi } from 'vitest';

const providers = vi.hoisted(() => ({
    getMetadataProviderSettings: vi.fn(),
    updateMetadataProviderSettings: vi.fn()
}));

vi.mock('lib/tesserafin-sdk', () => ({
    getMetadataProvidersApi: () => providers
}));
vi.mock('hooks/useApi', () => ({ useApi: vi.fn() }));

import type { TesserafinApi } from 'lib/tesserafin-sdk';
import { fetchProviderKeyStates, saveProviderKeys } from './providerKeys';

const api = {} as TesserafinApi;

function form(values: Record<string, string>) {
    const data = new FormData();
    for (const [name, value] of Object.entries(values)) data.set(name, value);
    return data;
}

describe('provider keys', () => {
    beforeEach(() => {
        vi.resetAllMocks();
        providers.getMetadataProviderSettings.mockImplementation(async () => ({
            data: {
                Tmdb: { ApiKey: '', IncludeAdult: true },
                Omdb: { ApiKey: 'stored-key', CastAndCrew: true },
                AudioDb: { ApiKey: '' }
            }
        }));
    });

    it('reports which keys are stored without giving them out', async () => {
        const states = await fetchProviderKeyStates(api);

        expect(states).toEqual({
            Tmdb: false,
            Omdb: true,
            AudioDb: false
        });
    });

    it('leaves every stored key alone when nothing is typed', async () => {
        await saveProviderKeys(
            api,
            form({ Tmdb: '', Omdb: '  ', AudioDb: '' })
        );

        expect(providers.updateMetadataProviderSettings).not.toHaveBeenCalled();
    });

    it.each([
        ['stores a typed key', { Omdb: ' new-key ' }, 'new-key'],
        ['removes a ticked key', { RemoveOmdb: 'on' }, '']
    ])('%s and keeps the other settings', async (_, values, stored) => {
        await saveProviderKeys(api, form(values));

        expect(providers.updateMetadataProviderSettings.mock.calls).toEqual([
            [
                {
                    metadataProviderSettings: {
                        Tmdb: { ApiKey: '', IncludeAdult: true },
                        Omdb: { ApiKey: stored, CastAndCrew: true },
                        AudioDb: { ApiKey: '' }
                    }
                }
            ]
        ]);
    });
});
