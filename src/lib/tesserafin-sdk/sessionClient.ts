import { isAxiosError } from 'axios';
import type { ConnectionState } from 'lib/serverConnections/connectionState';
import type { SavedServer } from 'lib/serverConnections/credentials';
import type {
    AuthenticationResult,
    EndPointInfo,
    UserDto
} from './generated/models';
import type { SessionOperations } from './sessionOperations';

import { createTesserafinApi, type TesserafinApi } from './client';
import { getItemDownloadUrl } from './downloadUrl';
import { loadAuthenticationApi, loadSystemApi, loadUserApi } from './httpApis';
import { ServerMessageType } from './serverMessages';
import { requestOperations } from './sessionOperations';
import Events from 'utils/events';
import { safeDecodeURIComponent } from 'utils/url';
import { detectBitrate } from 'utils/bitrateTest';

function requestError(error: unknown) {
    const status = isAxiosError(error) ? error.response?.status : undefined;
    if (status && status >= 400 && status <= 599)
        return new Response(null, { status });
    return new Error('Server request failed');
}

const dimensionKeys = [
    'width',
    'height',
    'maxWidth',
    'maxHeight',
    'fillWidth',
    'fillHeight'
];

/** A server connection and the presentation operations that use its SDK instance. */
export interface ApiClient extends SessionOperations {}

interface AjaxRequest {
    type?: string;
    url: string;
    data?: string;
    dataType?: 'text' | 'json';
    contentType?: string;
    headers?: Record<string, string>;
    timeout?: number;
}

export class ApiClient {
    readonly api: TesserafinApi;
    manualAddressOnly = false;
    onAuthenticated?: (
        client: ApiClient,
        result: AuthenticationResult
    ) => Promise<void>;
    getMaxBandwidth?: () => number | null;
    normalizeImageOptions?: (options: Record<string, unknown>) => void;
    private version = '';
    #server: SavedServer = {};
    #userId: string | null = null;
    #user?: UserDto;
    #endpoint?: EndPointInfo;
    #lastMessageId?: string;

    constructor(
        serverAddress: string,
        appName: string,
        appVersion: string,
        deviceName: string,
        deviceId: string
    ) {
        this.api = createTesserafinApi(
            serverAddress,
            '',
            {
                name: safeDecodeURIComponent(deviceName),
                id: safeDecodeURIComponent(deviceId)
            },
            {
                name: safeDecodeURIComponent(appName),
                version: safeDecodeURIComponent(appVersion)
            }
        );
    }

    serverInfo(value?: SavedServer) {
        if (value) this.#server = value;
        return this.#server;
    }

    serverId() {
        return this.#server.Id ?? '';
    }
    serverName() {
        return this.#server.Name ?? '';
    }
    appName() {
        return this.api.clientInfo.name;
    }
    appVersion() {
        return this.api.clientInfo.version;
    }
    deviceName() {
        return this.api.deviceInfo.name;
    }
    deviceId() {
        return this.api.deviceInfo.id;
    }
    accessToken() {
        return this.api.accessToken;
    }
    getCurrentUserId() {
        return this.#userId ?? '';
    }
    isLoggedIn() {
        return Boolean(this.#userId && this.api.accessToken);
    }

    serverAddress(address?: string) {
        if (address && address !== this.api.basePath) {
            this.api.update({ basePath: address });
            this.#endpoint = undefined;
            Events.trigger(this, 'serveraddresschanged');
        }
        return this.api.basePath;
    }

    updateServerInfo(info: SavedServer, address: string) {
        this.serverInfo(info);
        this.serverAddress(address);
    }

    setAuthenticationInfo(token: string | null, userId: string | null) {
        this.#user = undefined;
        this.#userId = userId || null;
        this.#server.AccessToken = token;
        this.#server.UserId = userId;
        this.api.update({ accessToken: userId ? token || '' : '' });
    }

    setSystemInfo(info: { Version?: string | null }) {
        this.version = info.Version ?? '';
    }
    serverVersion() {
        return this.version;
    }

    async authenticateUserByName(username: string, password?: string) {
        const api = await loadAuthenticationApi(this.api);
        const { data } = await api
            .authenticateUserByName({
                authenticateUserByName: {
                    Username: username,
                    Pw: password || ''
                }
            })
            .catch((error) => {
                throw requestError(error);
            });
        await this.onAuthenticated?.(this, data);
        return data;
    }

    async getQuickConnectEnabled() {
        const api = await loadAuthenticationApi(this.api);
        const { data } = await api.getQuickConnectEnabled();
        return data;
    }

    async quickConnect(secret: string) {
        const api = await loadAuthenticationApi(this.api);
        const { data } = await api
            .authenticateWithQuickConnect({
                quickConnectDto: { Secret: secret }
            })
            .catch((error) => {
                throw requestError(error);
            });
        await this.onAuthenticated?.(this, data);
        return data;
    }

    /** Starts a passkey sign-in (RFC-0012): a ceremony id and the WebAuthn request options. */
    async getPasskeySignInOptions() {
        const api = await loadAuthenticationApi(this.api);
        const { data } = await api.getPasskeySignInOptions().catch((error) => {
            throw requestError(error);
        });
        return data;
    }

    /** Finishes a passkey sign-in with the browser's assertion, opening a session like a password would. */
    async authenticateWithPasskey(ceremonyId: string, credential: unknown) {
        const api = await loadAuthenticationApi(this.api);
        const { data } = await api
            .authenticateWithPasskey({
                authenticateWithPasskeyRequest: {
                    CeremonyId: ceremonyId,
                    Credential: credential
                }
            })
            .catch((error) => {
                throw requestError(error);
            });
        await this.onAuthenticated?.(this, data);
        return data;
    }

    async logout() {
        try {
            if (this.accessToken())
                await this.request('POST', '/Sessions/Logout');
        } finally {
            this.setAuthenticationInfo(null, null);
        }
    }

    async getCurrentUser(cache = true) {
        if (!this.isLoggedIn()) throw new Error('Sign-in is required');
        if (cache && this.#user) return this.#user;
        const token = this.accessToken();
        const api = await loadUserApi(this.api);
        const { data } = await api.getCurrentUser().catch((error) => {
            throw requestError(error);
        });
        if (token !== this.accessToken()) throw new Error('Session changed');
        this.#user = { ...data, ServerId: data.ServerId || this.serverId() };
        return this.#user;
    }

    async getPublicSystemInfo() {
        const api = await loadSystemApi(this.api);
        const { data } = await api.getPublicSystemInfo();
        this.setSystemInfo(data);
        return data;
    }

    async getEndpointInfo() {
        if (this.#endpoint) return this.#endpoint;
        const api = await loadSystemApi(this.api);
        const { data } = await api.getEndpointInfo();
        this.#endpoint = data;
        return data;
    }

    getSavedEndpointInfo() {
        return this.#endpoint;
    }
    detectBitrate(force: boolean) {
        return detectBitrate(this.api, force);
    }

    subscribe(...args: Parameters<TesserafinApi['subscribe']>) {
        return this.api.subscribe(...args);
    }

    handleMessageReceived(message: {
        MessageId?: string;
        MessageType: string;
        Data?: { Id?: string };
    }) {
        if (message.MessageId && message.MessageId === this.#lastMessageId)
            return;
        this.#lastMessageId = message.MessageId;
        if (
            message.MessageType === ServerMessageType.UserDeleted ||
            (message.MessageType === ServerMessageType.UserUpdated &&
                message.Data?.Id === this.#userId)
        ) {
            this.#user = undefined;
        }
        Events.trigger(this, 'message', [message]);
    }

    getUrl(
        path: string,
        query?: Record<string, unknown>,
        serverAddress = this.api.basePath
    ) {
        const url = new URL(
            `${serverAddress.replace(/\/$/, '')}/${path.replace(/^\//, '')}`
        );
        for (const [key, value] of Object.entries(query ?? {})) {
            if (value !== undefined && value !== null && value !== '')
                url.searchParams.set(key, String(value));
        }
        return url.href;
    }

    getJSON(url: string, includeAuthorization = true) {
        return this.ajax({ url, dataType: 'json' }, includeAuthorization);
    }

    async ajax(
        {
            type = 'GET',
            url,
            data,
            dataType,
            contentType,
            headers,
            timeout
        }: AjaxRequest,
        includeAuthorization = true
    ) {
        const target = new URL(url, this.api.basePath);
        const server = new URL(this.api.basePath);
        if (
            includeAuthorization &&
            (target.origin !== server.origin ||
                !target.pathname.startsWith(
                    `${server.pathname.replace(/\/$/, '')}/`
                ))
        ) {
            throw new Error(
                'Authenticated request is outside the server connection'
            );
        }
        const response = await this.api.axiosInstance
            .request({
                url: target.href,
                method: type,
                data,
                timeout,
                responseType: 'text',
                transformResponse: [],
                validateStatus: () => true,
                headers: {
                    ...headers,
                    ...(includeAuthorization && {
                        Authorization: this.api.authorizationHeader
                    }),
                    ...(contentType && { 'Content-Type': contentType }),
                    ...(dataType === 'json' && { Accept: 'application/json' })
                }
            })
            .catch((error) => {
                throw requestError(error);
            });
        const responseHeaders = new Headers(
            Object.entries(response.headers).map(([key, value]) => [
                key,
                String(value)
            ])
        );
        const result = new Response(
            [204, 205, 304].includes(response.status) ? null : response.data,
            {
                status: response.status,
                statusText: response.statusText,
                headers: responseHeaders
            }
        );
        if (!result.ok) {
            Events.trigger(this, 'requestfail', [
                {
                    status: result.status,
                    errorCode: responseHeaders.get('X-Application-Error-Code')
                }
            ]);
            throw result;
        }
        if (result.status === 204 || result.status === 205) return undefined;
        if (dataType === 'json')
            return response.data ? result.json() : undefined;
        if (
            dataType === 'text' ||
            responseHeaders.get('content-type')?.startsWith('text/')
        )
            return result.text();
        return result;
    }

    request(
        method: string,
        path: string,
        query?: Record<string, unknown>,
        body?: unknown,
        dataType: AjaxRequest['dataType'] = 'json'
    ) {
        return this.ajax({
            type: method,
            url: this.getUrl(path, query),
            dataType,
            ...(body === undefined
                ? {}
                : {
                      data: JSON.stringify(body),
                      contentType: 'application/json'
                  })
        });
    }

    #imageUrl(id: string, options: Record<string, any> = {}, scaled = false) {
        const { type = 'Primary', index, minScale, ...query } = options;
        const ratio = Math.max(minScale || 1, globalThis.devicePixelRatio || 1);
        if (scaled) {
            for (const key of dimensionKeys)
                if (query[key]) query[key] = Math.round(query[key] * ratio);
        }
        query.quality ||= type.toLowerCase() === 'backdrop' ? 80 : 90;
        this.normalizeImageOptions?.(query);
        const path = `/Items/${encodeURIComponent(id)}/Images/${encodeURIComponent(type)}`;
        return this.getUrl(index == null ? path : `${path}/${index}`, query);
    }

    getImageUrl(id: string, options?: object) {
        return this.#imageUrl(id, options);
    }
    getScaledImageUrl(id: string, options?: object) {
        return this.#imageUrl(id, options, true);
    }
    /** The server sends the profile image as stored: it takes no size or quality. */
    getUserImageUrl(userId: string, tag: string) {
        return this.getUrl('/UserImage', { userId, tag });
    }
    getItemDownloadUrl(itemId: string) {
        return getItemDownloadUrl(this.api, { itemId });
    }
}

Object.assign(ApiClient.prototype, requestOperations);

export interface ConnectResponse {
    ApiClient: ApiClient;
    Servers: SavedServer[];
    State: ConnectionState;
}
