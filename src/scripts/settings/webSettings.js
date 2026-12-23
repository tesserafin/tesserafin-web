import DefaultConfig from '../../config.json';
import {
    THEME_REGISTRY,
    getSelectableThemeEntries
} from '../../themes/registry.ts';
import fetchLocal from '../../utils/fetchLocal.ts';

let data;

async function getConfig() {
    if (data) return Promise.resolve(data);
    try {
        const response = await fetchLocal('config.json', {
            cache: 'no-store'
        });

        if (!response.ok) {
            throw new Error('network response was not ok');
        }

        data = await response.json();

        return data;
    } catch (error) {
        console.warn('failed to fetch the web config file:', error);
        data = DefaultConfig;
        return data;
    }
}

export function getIncludeCorsCredentials() {
    return getConfig()
        .then((config) => !!config.includeCorsCredentials)
        .catch((error) => {
            console.warn('cannot get web config:', error);
            return false;
        });
}

export function getMultiServer() {
    // Enable multi-server support when served by webpack
    if (__WEBPACK_SERVE__) {
        return Promise.resolve(true);
    }

    return getConfig()
        .then((config) => {
            return !!config.multiserver;
        })
        .catch((error) => {
            console.warn('cannot get web config:', error);
            return false;
        });
}

export function getServers() {
    return getConfig()
        .then((config) => {
            return config.servers || [];
        })
        .catch((error) => {
            console.warn('cannot get web config:', error);
            return [];
        });
}

// The shared theme registry is the catalog for both display-settings interfaces.
const toLegacyTheme = (entry) => ({
    name: entry.name,
    id: entry.id,
    color: entry.color,
    default: entry.default
});

// Every registry entry — the resolution catalog `themeManager.js#getThemeStylesheetInfo` uses to
// map an id (including one restored from storage) onto a theme.
const REGISTRY_THEMES = THEME_REGISTRY.map(toLegacyTheme);

const internalDefaultTheme =
    REGISTRY_THEMES.find((theme) => theme.default) || REGISTRY_THEMES[0];

export function getThemes() {
    return Promise.resolve(REGISTRY_THEMES);
}

export const getDefaultTheme = () => internalDefaultTheme;

export function getMenuLinks() {
    return getConfig()
        .then((config) => {
            if (!config.menuLinks) {
                console.error(
                    'web config is invalid, missing menuLinks:',
                    config
                );
            }
            return config.menuLinks || [];
        })
        .catch((error) => {
            console.warn('cannot get web config:', error);
            return [];
        });
}

export function getPlugins() {
    return getConfig()
        .then((config) => {
            if (!config.plugins) {
                console.error(
                    'web config is invalid, missing plugins:',
                    config
                );
            }
            return config.plugins || DefaultConfig.plugins;
        })
        .catch((error) => {
            console.warn('cannot get web config:', error);
            return DefaultConfig.plugins;
        });
}
