import { debug } from 'utils/debug';

import { Credentials } from './credentials';

import { appHost } from 'components/apphost';
import appSettings from 'scripts/settings/appSettings';
import { setUserInfo } from 'scripts/settings/userSettings';
import { detectBitrate } from 'utils/bitrateTest';
import Dashboard from 'utils/dashboard';
import Events from 'utils/events';
import { createApiClient } from 'utils/serverApi/createApiClient';

import { disposePlaybackCredentials } from 'lib/playbackCredentials/broker';

import ConnectionManager from './connectionManager';

const normalizeImageOptions = (options) => {
    if (
        !options.quality &&
        (options.maxWidth ||
            options.width ||
            options.maxHeight ||
            options.height ||
            options.fillWidth ||
            options.fillHeight)
    ) {
        options.quality = 90;
    }
};

const getMaxBandwidth = () => {
    if (navigator.connection) {
        let max = navigator.connection.downlinkMax;
        if (max && max > 0 && max < Number.POSITIVE_INFINITY) {
            max /= 8;
            max *= 1000000;
            max *= 0.7;
            return parseInt(max, 10);
        }
    }

    return null;
};

class ServerConnections extends ConnectionManager {
    firstConnection = false;

    constructor() {
        super(...arguments);
        this.localApiClient = null;
        this.firstConnection = null;
        this.begun = null;

        Events.on(this, 'localusersignedout', (_e, logoutInfo) => {
            for (const apiClient of this.getApiClients()) {
                disposePlaybackCredentials(apiClient);
            }
            setUserInfo(null, null);
            // Ensure the updated credentials are persisted to storage
            credentialProvider.credentials(credentialProvider.credentials());

            if (
                window.NativeShell &&
                typeof window.NativeShell.onLocalUserSignedOut === 'function'
            ) {
                window.NativeShell.onLocalUserSignedOut(logoutInfo);
            }
        });

        Events.on(this, 'apiclientcreated', (_e, apiClient) => {
            apiClient.getMaxBandwidth = getMaxBandwidth;
            apiClient.normalizeImageOptions = normalizeImageOptions;
        });
    }

    initApiClient(server) {
        debug('creating ApiClient singleton');

        const apiClient = createApiClient(
            server,
            appHost.appName(),
            appHost.appVersion(),
            appHost.deviceName(),
            appHost.deviceId()
        );

        apiClient.manualAddressOnly = true;

        this.addApiClient(apiClient);

        this.setLocalApiClient(apiClient);

        debug('loaded ApiClient singleton');
    }

    /**
     * @returns {Promise<import('lib/tesserafin-sdk/sessionClient').ConnectResponse>} The result of the connection attempt.
     */
    connect(options) {
        return super.connect({
            enableAutoLogin: appSettings.enableAutoLogin(),
            ...options
        });
    }

    /** Begins the first connection while the rest of the application loads. */
    beginConnection() {
        this.begun = this.connect();
        // Whoever takes it handles its failure.
        this.begun.catch(() => {});
    }

    /** The connection already begun, for the first who asks; a new one otherwise. */
    takeConnection() {
        const connection = this.begun ?? this.connect();
        this.begun = null;
        return connection;
    }

    setLocalApiClient(apiClient) {
        if (apiClient) {
            this.localApiClient = apiClient;
            window.ApiClient = apiClient;
        }
    }

    getLocalApiClient() {
        return this.localApiClient;
    }

    /**
     * Gets the ApiClient that is currently connected.
     * @returns {import('lib/tesserafin-sdk/sessionClient').ApiClient|undefined} apiClient
     */
    currentApiClient() {
        let apiClient = this.getLocalApiClient();

        if (!apiClient) {
            const server = this.getLastUsedServer();

            if (server) {
                apiClient = this.getApiClient(server.Id);
            }
        }

        return apiClient;
    }

    /**
     * Gets the ApiClient that is currently connected or throws if not defined.
     * @async
     * @returns {Promise<ApiClient>} The current ApiClient instance.
     */
    async getCurrentApiClientAsync() {
        const apiClient = this.currentApiClient();
        if (!apiClient)
            throw new Error('[ServerConnection] No current ApiClient instance');

        return apiClient;
    }

    onLocalUserSignedIn(user) {
        const apiClient = this.getApiClient(user.ServerId);
        this.setLocalApiClient(apiClient);
        setTimeout(
            () => detectBitrate(this.getTesserafinApi(user.ServerId), true),
            6000
        );
        return setUserInfo(user.Id, apiClient).then(() => {
            if (
                window.NativeShell &&
                typeof window.NativeShell.onLocalUserSignedIn === 'function'
            ) {
                return window.NativeShell.onLocalUserSignedIn(
                    user,
                    apiClient.accessToken()
                );
            }
            return Promise.resolve();
        });
    }
}

const credentialProvider = new Credentials();

const capabilities = Dashboard.capabilities(appHost);

export default new ServerConnections(
    credentialProvider,
    () => appHost.appName(),
    () => appHost.appVersion(),
    () => appHost.deviceName(),
    () => appHost.deviceId(),
    capabilities
);
