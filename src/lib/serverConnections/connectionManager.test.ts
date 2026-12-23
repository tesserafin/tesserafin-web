import { beforeEach, describe, expect, it, vi } from 'vitest';

import { MINIMUM_VERSION } from 'lib/tesserafin-sdk/versions';

import { ConnectionState } from './connectionState';

/**
 * What `connectToServer` answers. The requests are stubbed at `utils/fetch`, whose `ajax` rejects with the
 * response when the server refuses, and with an error, or nothing, when it does not answer.
 */

const ajax = vi.fn();

vi.mock('utils/fetch', () => ({
    ajax: (...args: unknown[]) => ajax(...args)
}));

/** An API client on which every method exists and does nothing, but for the user of a saved session. */
const createApiClientStub = () =>
    new Proxy(
        {
            getCurrentUser: async () => ({ Id: 'user', ServerId: SERVER_ID })
        } as Record<string, unknown>,
        {
            get: (target, prop: string | symbol) => {
                if (prop in target) return target[prop as string];
                if (typeof prop === 'symbol') return undefined;
                // Private members such as `_sdk`/`api` are assigned with `??=`
                // and must stay undefined until then; everything else is called as a method.
                if (prop.startsWith('_')) return undefined;
                const method = vi.fn();
                target[prop] = method;
                return method;
            },
            set: (target, prop: string, value) => {
                target[prop] = value;
                return true;
            }
        }
    );

const createApiClient = vi.fn(() => createApiClientStub());

vi.mock('utils/serverApi/createApiClient', () => ({
    createApiClient: () => createApiClient()
}));

const SERVER_ID = 'server-under-test';

const createCredentialProvider = () => {
    const credentials = { Servers: [] as Record<string, unknown>[] };

    return {
        credentials: (val?: typeof credentials) => {
            if (val) Object.assign(credentials, val);
            return credentials;
        },
        addOrUpdateServer: (
            servers: Record<string, unknown>[],
            server: Record<string, unknown>
        ) => {
            servers.push(server);
            return server;
        }
    };
};

const createConnectionManager = async () => {
    const { default: ConnectionManager } = await import('./connectionManager');

    return new ConnectionManager(
        createCredentialProvider(),
        'Tesserafin Web',
        '1.0.0',
        'Test Device',
        'test-device-id',
        {}
    );
};

/** A server that only ever answers on its manual address, as the bundled web app does. */
const manualServer = () => ({
    Id: SERVER_ID,
    ManualAddress: 'http://tesserafin.test:8096',
    manualAddressOnly: true
});

const publicInfo = (version: string) => ({
    Id: SERVER_ID,
    ServerName: 'Tesserafin Test Server',
    Version: version,
    StartupWizardCompleted: true
});

beforeEach(() => {
    ajax.mockReset();
    createApiClient.mockClear();
});

it('reuses the API client of a server', async () => {
    const connectionManager = await createConnectionManager();
    const server = manualServer();
    const first = connectionManager._getOrAddApiClient(
        server,
        server.ManualAddress
    );

    expect(
        connectionManager._getOrAddApiClient(server, server.ManualAddress)
    ).toBe(first);
    expect(createApiClient).toHaveBeenCalledTimes(1);
    expect(ajax).not.toHaveBeenCalled();
});

describe('the version of the server', () => {
    it('is accepted from the pinned contract on, which is no Jellyfin version', async () => {
        const connectionManager = await createConnectionManager();
        ajax.mockResolvedValue(publicInfo(MINIMUM_VERSION));

        const result = await connectionManager.connectToServer(manualServer());

        expect(MINIMUM_VERSION).toBe('0.3.0');
        expect(result.State).toBe(ConnectionState.ServerSignIn);
    });

    it('is refused below the pinned contract', async () => {
        const connectionManager = await createConnectionManager();
        ajax.mockResolvedValue(publicInfo('0.2.0'));

        const result = await connectionManager.connectToServer(manualServer());

        expect(result.State).toBe(ConnectionState.ServerUpdateNeeded);
    });

    it('is compared with another minimum when one is set', async () => {
        const connectionManager = await createConnectionManager();
        connectionManager.minServerVersion('2.0.0');
        ajax.mockResolvedValue(publicInfo('1.0.0'));

        const result = await connectionManager.connectToServer(manualServer());

        expect(result.State).toBe(ConnectionState.ServerUpdateNeeded);
    });
});

describe('the saved session', () => {
    const savedServer = () => ({
        ...manualServer(),
        AccessToken: 'saved-token',
        UserId: 'user'
    });

    it('is checked with the server it belongs to, and kept', async () => {
        const connectionManager = await createConnectionManager();
        const server = {
            ...savedServer(),
            ManualAddress: 'http://tesserafin.test:8096/media'
        };
        ajax.mockResolvedValue(publicInfo(MINIMUM_VERSION));

        const result = await connectionManager.connectToServer(server);

        expect(result.State).toBe(ConnectionState.SignedIn);
        expect(server.AccessToken).toBe('saved-token');
        expect(ajax).toHaveBeenNthCalledWith(
            2,
            expect.objectContaining({
                url: 'http://tesserafin.test:8096/media/System/Info',
                headers: {
                    Authorization:
                        'MediaBrowser Client="Tesserafin%20Web", Device="Test%20Device", DeviceId="test-device-id", Version="1.0.0", Token="saved-token"'
                }
            })
        );
    });

    it.each([401, 403])(
        'ends when the server refuses it (%i)',
        async (status) => {
            const connectionManager = await createConnectionManager();
            const server = savedServer();
            ajax.mockResolvedValueOnce(publicInfo(MINIMUM_VERSION));
            ajax.mockRejectedValueOnce(new Response(null, { status }));

            const result = await connectionManager.connectToServer(server);

            expect(result.State).toBe(ConnectionState.ServerSignIn);
            expect(server).toMatchObject({ AccessToken: null, UserId: null });
        }
    );

    it.each([
        ['the request was cancelled', new TypeError('Failed to fetch')],
        ['the request timed out', undefined],
        ['the server is starting', new Response(null, { status: 503 })]
    ])('survives when %s', async (_reason, failure) => {
        const connectionManager = await createConnectionManager();
        const server = savedServer();
        ajax.mockResolvedValueOnce(publicInfo(MINIMUM_VERSION));
        ajax.mockRejectedValueOnce(failure);

        const result = await connectionManager.connectToServer(server);

        expect(result.State).toBe(ConnectionState.Unavailable);
        expect(server).toMatchObject({
            AccessToken: 'saved-token',
            UserId: 'user'
        });
    });
});
