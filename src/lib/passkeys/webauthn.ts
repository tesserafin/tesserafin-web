/**
 * The browser side of passkeys (RFC-0012 §5): when they can work here, and the two WebAuthn calls.
 *
 * Options travel from the server as WebAuthn JSON (base64url strings), and answers go back the same way.
 * Browsers that have `PublicKeyCredential.parseCreationOptionsFromJSON` and `toJSON()` do the conversion;
 * for the others the small fallback below does it, with no dependency.
 */

/** What the server says about passkeys, from `/System/Info/Public`. */
export interface PasskeyServerInfo {
    PasskeysEnabled?: boolean;
    PasskeyRelyingPartyId?: string | null;
}

export type PasskeySupport =
    /** The server has passkeys off: show nothing. */
    | { kind: 'off' }
    /** This browser or page cannot use passkeys at all (no WebAuthn, or not a secure page). */
    | { kind: 'unsupported'; expectedOrigin: string }
    /** The page is on another host than the passkey domain, so the browser would refuse. */
    | { kind: 'wrong-host'; expectedOrigin: string; currentOrigin: string }
    | { kind: 'ready' };

interface PasskeyEnvironment {
    hostname: string;
    origin: string;
    isSecureContext: boolean;
    hasWebAuthn: boolean;
}

function currentEnvironment(): PasskeyEnvironment {
    return {
        hostname: window.location.hostname,
        origin: window.location.origin,
        isSecureContext: window.isSecureContext,
        hasWebAuthn: typeof window.PublicKeyCredential === 'function'
    };
}

/** Decides whether passkey controls can work on this page (RFC-0012 §5.1). */
export function passkeySupport(
    info: PasskeyServerInfo | undefined,
    env: PasskeyEnvironment = currentEnvironment()
): PasskeySupport {
    const rpId = info?.PasskeyRelyingPartyId?.toLowerCase();
    if (!info?.PasskeysEnabled || !rpId) return { kind: 'off' };

    const expectedOrigin = `${rpId === 'localhost' ? 'http' : 'https'}://${rpId}`;
    if (!env.hasWebAuthn || !env.isSecureContext) {
        return { kind: 'unsupported', expectedOrigin };
    }

    const host = env.hostname.toLowerCase();
    if (host !== rpId && !host.endsWith(`.${rpId}`)) {
        return {
            kind: 'wrong-host',
            expectedOrigin,
            currentOrigin: env.origin
        };
    }

    return { kind: 'ready' };
}

/** True when the person dismissed the browser's prompt, or it timed out: nothing to report. */
export function isPasskeyCancel(error: unknown): boolean {
    return (
        error instanceof DOMException &&
        (error.name === 'NotAllowedError' || error.name === 'AbortError')
    );
}

export function base64UrlToBuffer(value: string): ArrayBuffer {
    const base64 = value.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes.buffer;
}

export function bufferToBase64Url(
    buffer: ArrayBuffer | ArrayBufferView
): string {
    const bytes =
        buffer instanceof ArrayBuffer
            ? new Uint8Array(buffer)
            : new Uint8Array(
                  buffer.buffer,
                  buffer.byteOffset,
                  buffer.byteLength
              );
    let binary = '';
    for (const byte of bytes) binary += String.fromCharCode(byte);
    return btoa(binary)
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '');
}

type Json = Record<string, unknown>;

interface PublicKeyCredentialStatics {
    parseCreationOptionsFromJSON?: (
        json: unknown
    ) => PublicKeyCredentialCreationOptions;
    parseRequestOptionsFromJSON?: (
        json: unknown
    ) => PublicKeyCredentialRequestOptions;
    isConditionalMediationAvailable?: () => Promise<boolean>;
}

function statics(): PublicKeyCredentialStatics {
    return (globalThis.PublicKeyCredential ??
        {}) as unknown as PublicKeyCredentialStatics;
}

function descriptors(
    list: unknown
): PublicKeyCredentialDescriptor[] | undefined {
    if (!Array.isArray(list)) return undefined;
    return (list as Json[]).map((d) => ({
        ...d,
        type: 'public-key',
        id: base64UrlToBuffer(d.id as string)
    })) as PublicKeyCredentialDescriptor[];
}

export function parseCreationOptions(
    json: Json
): PublicKeyCredentialCreationOptions {
    const parse = statics().parseCreationOptionsFromJSON;
    if (parse) return parse(json);
    const user = json.user as Json;
    return {
        ...json,
        challenge: base64UrlToBuffer(json.challenge as string),
        user: { ...user, id: base64UrlToBuffer(user.id as string) },
        excludeCredentials: descriptors(json.excludeCredentials)
    } as unknown as PublicKeyCredentialCreationOptions;
}

export function parseRequestOptions(
    json: Json
): PublicKeyCredentialRequestOptions {
    const parse = statics().parseRequestOptionsFromJSON;
    if (parse) return parse(json);
    return {
        ...json,
        challenge: base64UrlToBuffer(json.challenge as string),
        allowCredentials: descriptors(json.allowCredentials)
    } as unknown as PublicKeyCredentialRequestOptions;
}

/** `PublicKeyCredential.toJSON()`, or the same shape built by hand. */
export function credentialToJson(credential: PublicKeyCredential): Json {
    const withJson = credential as PublicKeyCredential & {
        toJSON?: () => Json;
    };
    if (typeof withJson.toJSON === 'function')
        return withJson.toJSON() as unknown as Json;

    const response = credential.response as AuthenticatorResponse & {
        attestationObject?: ArrayBuffer;
        authenticatorData?: ArrayBuffer;
        signature?: ArrayBuffer;
        userHandle?: ArrayBuffer | null;
        getTransports?: () => string[];
    };
    const out: Json = {
        clientDataJSON: bufferToBase64Url(response.clientDataJSON)
    };
    if (response.attestationObject) {
        out.attestationObject = bufferToBase64Url(response.attestationObject);
        out.transports = response.getTransports?.() ?? [];
    }
    if (response.authenticatorData)
        out.authenticatorData = bufferToBase64Url(response.authenticatorData);
    if (response.signature)
        out.signature = bufferToBase64Url(response.signature);
    if (response.userHandle)
        out.userHandle = bufferToBase64Url(response.userHandle);

    return {
        id: credential.id,
        rawId: bufferToBase64Url(credential.rawId),
        type: credential.type,
        response: out,
        clientExtensionResults: credential.getClientExtensionResults()
    };
}

/** Asks the browser to create a passkey for these server options; resolves to the JSON the server verifies. */
export async function createPasskey(options: Json): Promise<Json> {
    const credential = await navigator.credentials.create({
        publicKey: parseCreationOptions(options)
    });
    if (!credential)
        throw new DOMException('No passkey was created', 'NotAllowedError');
    return credentialToJson(credential as PublicKeyCredential);
}

/**
 * Asks the browser for a passkey assertion. With `conditional`, the browser offers saved passkeys in the
 * username field's autofill instead of opening a dialog (RFC-0012 §5.3).
 */
export async function getPasskey(
    options: Json,
    {
        conditional = false,
        signal
    }: { conditional?: boolean; signal?: AbortSignal } = {}
): Promise<Json> {
    const credential = await navigator.credentials.get({
        publicKey: parseRequestOptions(options),
        mediation: conditional ? 'conditional' : 'optional',
        signal
    });
    if (!credential)
        throw new DOMException('No passkey was chosen', 'NotAllowedError');
    return credentialToJson(credential as PublicKeyCredential);
}

/** Whether this browser can offer passkeys in autofill. */
export async function isAutofillAvailable(): Promise<boolean> {
    try {
        return (await statics().isConditionalMediationAvailable?.()) === true;
    } catch {
        return false;
    }
}
