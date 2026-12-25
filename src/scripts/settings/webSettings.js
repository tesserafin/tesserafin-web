import DefaultConfig from '../../config.json';
import fetchLocal from '../../utils/fetchLocal.ts';

let config;

async function fetchConfig() {
    try {
        const response = await fetchLocal('config.json', {
            cache: 'no-store'
        });

        if (!response.ok) {
            throw new Error('network response was not ok');
        }

        return await response.json();
    } catch (error) {
        console.warn('failed to fetch the web config file:', error);
        return DefaultConfig;
    }
}

/** The file is read once: who asks while it is on its way waits for the same answer. */
export function getConfig() {
    config ??= fetchConfig();
    return config;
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
