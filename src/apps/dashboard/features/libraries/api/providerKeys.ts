import { useQuery } from '@tanstack/react-query';
import type { AxiosRequestConfig } from 'axios';
import { useApi } from 'hooks/useApi';
import { getPluginApi, type TesserafinApi } from 'lib/tesserafin-sdk';

export const PROVIDER_KEYS_QUERY_KEY = 'ProviderKeys';

/** The metadata providers that need a key from the administrator. */
export const KEYED_PROVIDERS = [
    {
        name: 'TheMovieDb',
        pluginId: 'b8715ed1-6c47-4528-9ad3-f72deb539cd4',
        setting: 'TmdbApiKey',
        site: 'https://www.themoviedb.org/settings/api'
    },
    {
        name: 'OMDb',
        pluginId: 'a628c0da-fac5-4c7e-9d1a-7134223f14c8',
        setting: 'OmdbApiKey',
        site: 'https://www.omdbapi.com/apikey.aspx'
    },
    {
        name: 'TheAudioDB',
        pluginId: 'a629c0da-fac5-4c7e-931a-7174223f14c8',
        setting: 'AudioDbApiKey',
        site: 'https://www.theaudiodb.com/'
    }
] as const;

type KeyedProvider = (typeof KEYED_PROVIDERS)[number];

const fetchSettings = async (
    api: TesserafinApi,
    { pluginId }: KeyedProvider,
    options?: AxiosRequestConfig
) => {
    const { data } = await getPluginApi(api).getPluginConfiguration(
        { pluginId },
        options
    );
    return data as Record<string, unknown>;
};

/** Which providers have a key. The query cache is stored on disk, so the keys stay out of it. */
export const fetchProviderKeyStates = async (
    api: TesserafinApi,
    options?: AxiosRequestConfig
) =>
    Object.fromEntries(
        await Promise.all(
            KEYED_PROVIDERS.map(async (provider) => {
                const settings = await fetchSettings(api, provider, options);
                return [provider.setting, !!settings[provider.setting]];
            })
        )
    ) as Record<KeyedProvider['setting'], boolean>;

/** Stores the keys that were typed and removes those ticked for removal; the others stay. */
export const saveProviderKeys = async (api: TesserafinApi, form: FormData) => {
    for (const provider of KEYED_PROVIDERS) {
        const { pluginId, setting } = provider;
        const typed = form.get(setting)?.toString().trim();
        if (!typed && !form.has(`Remove${setting}`)) continue;

        const settings = await fetchSettings(api, provider);
        await getPluginApi(api).updatePluginConfiguration(
            { pluginId },
            { data: { ...settings, [setting]: typed ?? '' } }
        );
    }
};

export const useProviderKeyStates = () => {
    const { api } = useApi();

    return useQuery({
        queryKey: [PROVIDER_KEYS_QUERY_KEY],
        queryFn: ({ signal }) => fetchProviderKeyStates(api!, { signal }),
        enabled: !!api
    });
};
