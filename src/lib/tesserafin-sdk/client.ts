/**
 * Construction wrapper for the Reefin SDK, split out of `index.ts` so call sites that only need
 * to *build* a `TesserafinApi` (notably `utils/jellyfin-apiclient/compat.ts`, reached eagerly from
 * `lib/jellyfin-apiclient/ServerConnections.js`) do not transitively pull the generated
 * `generated/api.ts` barrel - and with it all 47 generated `*Api` classes - into the main bundle.
 *
 * `index.ts` re-exports everything here, so the public `lib/tesserafin-sdk` surface is unchanged.
 * Imports below deliberately point at concrete generated modules rather than `./generated`.
 */
import globalAxios, { type AxiosInstance } from 'axios';

import { Configuration } from './generated/configuration';

/**
 * The protocol-level client identity sent to the server as part of the `Authorization` header
 * (`MediaBrowser Client="...", Device="...", ...`) - what the server-side session list, Quick
 * Connect, and per-device capability negotiation all key off.
 *
 * docs/tesserafin/branding-audit.md categorie 1 documents why this is still `'Tesserafin Web'` today:
 * renaming it requires a coordinated server-side migration of existing sessions (Quick Connect,
 * device management), not just a client-side string change. `src/components/apphost.js:11`
 * (`const appName = 'Tesserafin Web'`) and `src/utils/image.ts:84` (`case 'Tesserafin Web':`, the
 * device-icon lookup keyed on this exact string) are the two places that currently have to change
 * together if this value ever does - see the design doc §4.4 for the full articulation-point
 * rationale.
 *
 * This constant is the single point a future rename touches on the `tesserafin-sdk` side.
 * `utils/jellyfin-apiclient/compat.ts`'s `toTesserafinApi()` (design doc §8 PR3) reads it when building
 * the parallel `TesserafinApi` instance described on the `TesserafinApi` class below; `toApi()` (the
 * `@jellyfin/sdk` instance every existing call site still uses) is untouched and keeps deriving the
 * *same* literal from `appHost.appName()` - both paths send an identical `Authorization` header
 * today, so wiring this constant in changed nothing observable server-side. It gives a future
 * connection-layer PR one constant to edit instead of the two coupled call sites
 * (`apphost.js:11`/`image.ts:84`) once a real rename is coordinated with the server.
 */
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

    /** Updates the connection's server address, identity and session credentials. */
    update(data: {
        basePath?: string;
        clientInfo?: TesserafinClientInfo;
        deviceInfo?: TesserafinDeviceInfo;
        accessToken?: string;
    }): void {
        if (data.basePath) {
            this._basePath = data.basePath;
        }
        if (data.clientInfo) {
            this._clientInfo = data.clientInfo;
        }
        if (data.deviceInfo) {
            this._deviceInfo = data.deviceInfo;
        }
        if (data.accessToken !== undefined) {
            this._accessToken = data.accessToken;
        }
    }
}

/** The `tesserafin-sdk` equivalent of `@jellyfin/sdk`'s `Jellyfin` class: holds the identity for a
 * client instance and mints `TesserafinApi`s for individual server connections from it. */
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
