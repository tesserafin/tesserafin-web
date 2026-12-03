/** Media capabilities use the SDK configured for the current server connection. */
import type { PlaybackCapabilityRequestDto } from 'lib/tesserafin-sdk/generated/models/playback-capability-request-dto';

import { PlaybackCredentialBroker } from './PlaybackCredentialBroker';

/** The `ApiClient` shape this module reads. Deliberately narrow. */
interface CredentialCapableApiClient {
    serverId: () => string;
    getCurrentUserId: () => string;
    deviceId: () => string;
    accessToken: () => string;
    serverAddress: () => string;
    api?: {
        basePath: string;
        configuration: unknown;
    };
    _credentialRuntime?: {
        broker: PlaybackCredentialBroker;
    };
}

function requireTesserafinApi(apiClient: CredentialCapableApiClient) {
    const api = apiClient.api;
    if (!api) {
        // Failed initialisation is a refusal, not a silent degrade to the durable token.
        throw new Error(
            '[playbackCredentials] the tesserafin-sdk instance is not initialised for this ApiClient'
        );
    }
    return api;
}

/**
 * Build the broker for one `ApiClient`.
 *
 * Every dependency is a getter rather than a captured value: an `ApiClient`'s user, device and
 * access token all change in place across re-login, and a captured token is how a broker keeps
 * minting for a session that ended.
 */
export function createBroker(
    apiClient: CredentialCapableApiClient
): PlaybackCredentialBroker {
    return new PlaybackCredentialBroker({
        serverId: () => apiClient.serverId(),
        userId: () => apiClient.getCurrentUserId(),
        deviceId: () => apiClient.deviceId(),
        accessToken: () => apiClient.accessToken(),
        mintCapability: async (request: PlaybackCapabilityRequestDto) => {
            const api = requireTesserafinApi(apiClient);
            const { PlaybackCredentialsApi } = await import(
                'lib/tesserafin-sdk/generated/api/playback-credentials-api'
            );
            const client = new PlaybackCredentialsApi(
                api.configuration as never,
                api.basePath
            );
            const response = await client.mintPlaybackCapability({
                playbackCapabilityRequestDto: request
            });
            return response.data;
        },
        renewCapability: async (capabilityId: string) => {
            const api = requireTesserafinApi(apiClient);
            const { PlaybackCredentialsApi } = await import(
                'lib/tesserafin-sdk/generated/api/playback-credentials-api'
            );
            const client = new PlaybackCredentialsApi(
                api.configuration as never,
                api.basePath
            );
            const response = await client.renewPlaybackCapability({
                capabilityId
            });
            return response.data;
        }
    });
}

/**
 * The media broker for one `ApiClient`, built once.
 *
 * Idempotent: called again for the same `ApiClient`, it returns the existing broker rather than
 * building a second one, because two brokers on one connection would each keep their own renewal
 * timers.
 */
export function createCredentialRuntime(
    apiClient: CredentialCapableApiClient
): { broker: PlaybackCredentialBroker } {
    const existing = apiClient._credentialRuntime;
    // A cached runtime is reused ONLY while it is still alive. `disposePlaybackCredentials` clears
    // this field, so a dead one should never be seen here; the check is what stops a future
    // teardown path that forgets to clear it from silently handing the next session a broker that
    // refuses every mint.
    if (existing && !existing.broker.isDisposed) return existing;

    const broker = createBroker(apiClient);
    const runtime = { broker };
    apiClient._credentialRuntime = runtime;
    return runtime;
}
