import globalAxios, { type AxiosInstance } from 'axios';

import {
    ConnectionSocket,
    type SubscriptionIntervals
} from './connectionSocket';
import type { ServerMessage, ServerMessageType } from './serverMessages';
import { Configuration } from './generated/configuration';

/** Client name used for Tesserafin Web sessions. */
export const TESSERAFIN_CLIENT_IDENTITY = {
    /** Sent as `Client="..."` in the `Authorization` header. */
    name: 'Tesserafin Web'
} as const;

/** Client name/version pair sent as `Client="..."`/`Version="..."` in the `Authorization` header. */
export interface TesserafinClientInfo {
    name: string;
    version: string;
}

/** Device name/id pair sent as `Device="..."`/`DeviceId="..."` in the `Authorization` header. */
export interface TesserafinDeviceInfo {
    name: string;
    id: string;
}

/**
 * Builds the `MediaBrowser ...` `Authorization` header value. Same format/field order as
 * `@jellyfin/sdk`'s `getAuthorizationHeader` (`lib/utils/authentication.js`) - the server-side
 * parser (`Reefin.Server.Authentication`, inherited from Jellyfin) expects this exact shape
 * regardless of which SDK produced it.
 */
const buildAuthorizationHeader = (
    clientInfo: TesserafinClientInfo,
    deviceInfo: TesserafinDeviceInfo,
    accessToken: string
): string =>
    [
        `MediaBrowser Client="${encodeURIComponent(clientInfo.name)}"`,
        `Device="${encodeURIComponent(deviceInfo.name)}"`,
        `DeviceId="${encodeURIComponent(deviceInfo.id)}"`,
        `Version="${encodeURIComponent(clientInfo.version)}"`,
        `Token="${encodeURIComponent(accessToken)}"`
    ].join(', ');

/**
 * HTTP client configuration for one server connection. ConnectionManager updates the cached
 * instance when the address or session credentials change. New generated API instances read
 * the current configuration when they are created.
 */
export class TesserafinApi {
    private readonly socket = new ConnectionSocket(this);
    private _basePath: string;
    private _clientInfo: TesserafinClientInfo;
    private _deviceInfo: TesserafinDeviceInfo;
    private _accessToken: string;

    /** The underlying axios instance every generated `*Api` class ends up calling through. */
    public readonly axiosInstance: AxiosInstance;

    constructor(
        basePath: string,
        clientInfo: TesserafinClientInfo,
        deviceInfo: TesserafinDeviceInfo,
        accessToken = '',
        axiosInstance: AxiosInstance = globalAxios
    ) {
        this._basePath = basePath.endsWith('/')
            ? basePath.slice(0, -1)
            : basePath;
        this._clientInfo = clientInfo;
        this._deviceInfo = deviceInfo;
        this._accessToken = accessToken;
        this.axiosInstance = axiosInstance;
    }

    get basePath(): string {
        return this._basePath;
    }

    get accessToken(): string {
        return this._accessToken;
    }

    get clientInfo(): TesserafinClientInfo {
        return this._clientInfo;
    }

    get deviceInfo(): TesserafinDeviceInfo {
        return this._deviceInfo;
    }

    /** The `Authorization` header value for this connection - see `buildAuthorizationHeader`. */
    get authorizationHeader(): string {
        return buildAuthorizationHeader(
            this._clientInfo,
            this._deviceInfo,
            this._accessToken
        );
    }

    /**
     * A `generated/configuration.ts` `Configuration` pre-populated with `basePath` and the
     * `Authorization` header, ready to pass into any generated `*Api`/`*ApiFactory` constructor
     * alongside `basePath`/`axiosInstance`. Same shape as `@jellyfin/sdk`'s `Api.configuration`
     * getter.
     */
    /**
     * Absolute URL for a server path on this connection, with optional query parameters - the
     * `@jellyfin/sdk` `Api.getUri` equivalent, for places that need a plain URL (an `<img src>`)
     * rather than a request. No credential is added to the URL.
     */
    getUri(path: string, params?: Record<string, unknown>): string {
        const query = new URLSearchParams();
        for (const [key, value] of Object.entries(params ?? {})) {
            if (value !== undefined && value !== null) {
                query.set(key, String(value));
            }
        }
        const search = query.toString();
        return `${this._basePath}${path}${search ? `?${search}` : ''}`;
    }

    get configuration(): Configuration {
        return new Configuration({
            basePath: this._basePath,
            baseOptions: {
                headers: {
                    Authorization: this.authorizationHeader
                }
            }
        });
    }

    subscribe<T extends ServerMessageType>(
        types: readonly T[],
        handler: (message: ServerMessage<T>) => void,
        intervals?: SubscriptionIntervals
    ): () => void {
        return this.socket.subscribe(
            types,
            (message) => handler(message as ServerMessage<T>),
            intervals
        );
    }

    /** Updates the connection's server address, identity and session credentials. */
    update(data: {
        basePath?: string;
        clientInfo?: TesserafinClientInfo;
        deviceInfo?: TesserafinDeviceInfo;
        accessToken?: string;
    }): void {
        const address = data.basePath?.replace(/\/$/, '') || this._basePath;
        const credentialsChanged =
            address !== this._basePath ||
            (data.accessToken !== undefined &&
                data.accessToken !== this._accessToken);
        this._basePath = address;
        if (data.clientInfo) {
            this._clientInfo = data.clientInfo;
        }
        if (data.deviceInfo) {
            this._deviceInfo = data.deviceInfo;
        }
        if (data.accessToken !== undefined) {
            this._accessToken = data.accessToken;
        }
        if (credentialsChanged) this.socket.reconnect();
    }
}

/** Creates API instances with the same client and device identity. */
export class TesserafinSdk {
    public readonly clientInfo: TesserafinClientInfo;
    public readonly deviceInfo: TesserafinDeviceInfo;

    constructor(parameters: {
        clientInfo: TesserafinClientInfo;
        deviceInfo: TesserafinDeviceInfo;
    }) {
        this.clientInfo = parameters.clientInfo;
        this.deviceInfo = parameters.deviceInfo;
    }

    createApi(
        basePath: string,
        accessToken?: string,
        axiosInstance?: AxiosInstance
    ): TesserafinApi {
        return new TesserafinApi(
            basePath,
            this.clientInfo,
            this.deviceInfo,
            accessToken,
            axiosInstance
        );
    }
}

/**
 * Convenience one-shot equivalent of `new TesserafinSdk({ clientInfo, deviceInfo }).createApi(...)`.
 * `clientInfo.name` defaults to `TESSERAFIN_CLIENT_IDENTITY.name` (today's `'Tesserafin Web'`) so callers
 * that don't need to override it - which, until the connection layer migrates, is everyone - get
 * the single point of truth for free.
 */
export const createTesserafinApi = (
    basePath: string,
    accessToken: string,
    deviceInfo: TesserafinDeviceInfo,
    clientInfo: TesserafinClientInfo = {
        name: TESSERAFIN_CLIENT_IDENTITY.name,
        version: '0.0.0'
    },
    axiosInstance?: AxiosInstance
): TesserafinApi =>
    new TesserafinSdk({ clientInfo, deviceInfo }).createApi(
        basePath,
        accessToken,
        axiosInstance
    );
