import { useQuery } from '@tanstack/react-query';
import type { AxiosRequestConfig } from 'axios';
import { useApi } from 'hooks/useApi';
import {
    getMetadataProvidersApi,
    type TesserafinApi
} from 'lib/tesserafin-sdk';

export const PROVIDER_KEYS_QUERY_KEY = 'ProviderKeys';

/** The metadata providers that need a key from the administrator. */
export const KEYED_PROVIDERS = [
    {
        name: 'TheMovieDb',
        setting: 'Tmdb',
        site: 'https://www.themoviedb.org/settings/api'
    },
    {
        name: 'OMDb',
        setting: 'Omdb',
        site: 'https://www.omdbapi.com/apikey.aspx'
    },
    {
        name: 'TheAudioDB',
        setting: 'AudioDb',
        site: 'https://www.theaudiodb.com/'
    }
] as const;

/** Whether each provider has a key. */
export type ProviderKeyStates = Record<
    (typeof KEYED_PROVIDERS)[number]['setting'],
    boolean
>;

/** Which providers have a key. The query cache is stored on disk, so the keys stay out of it. */
export const fetchProviderKeyStates = async (
    api: TesserafinApi,
    options?: AxiosRequestConfig
) => {
    const { data } =
        await getMetadataProvidersApi(api).getMetadataProviderSettings(options);

    return Object.fromEntries(
        KEYED_PROVIDERS.map(({ setting }) => [setting, !!data[setting]?.ApiKey])
    ) as ProviderKeyStates;
};

/** Stores the keys that were typed and removes those ticked for removal; the others stay. */
export const saveProviderKeys = async (api: TesserafinApi, form: FormData) => {
    const changes = KEYED_PROVIDERS.flatMap(({ setting }) => {
        const typed = form.get(setting)?.toString().trim();
        return typed || form.has(`Remove${setting}`)
            ? [{ setting, ApiKey: typed ?? '' }]
            : [];
    });
    if (!changes.length) return;

    const providers = getMetadataProvidersApi(api);
    const { data: settings } = await providers.getMetadataProviderSettings();
    for (const { setting, ApiKey } of changes) {
        settings[setting] = { ...settings[setting], ApiKey };
    }
    await providers.updateMetadataProviderSettings({
        metadataProviderSettings: settings
    });
};

export const useProviderKeyStates = () => {
    const { api } = useApi();

    return useQuery({
        queryKey: [PROVIDER_KEYS_QUERY_KEY],
        queryFn: ({ signal }) => fetchProviderKeyStates(api!, { signal }),
        enabled: !!api
    });
};
