/**
 * The server's passkey-domain rules (`PasskeyRelyingParty` on the server), checked in the dashboard
 * before saving: the server refuses the same settings, but outside development it only answers
 * "Error processing request.", so the reasons have to be found here.
 */

/** A reason the settings are refused: a translation key and its arguments. */
export interface PasskeySettingsError {
    key: string;
    args: string[];
}

const IPV4 = /^\d{1,3}(\.\d{1,3}){3}$/;
const IPV6 = /^\[?[0-9a-f]*:[0-9a-f:.]*\]?$/;
const HOST_LABELS =
    /^(?!-)[a-z0-9-]{1,63}(?<!-)(\.(?!-)[a-z0-9-]{1,63}(?<!-))*$/;

export function validateRelyingPartyId(
    rpId: string
): PasskeySettingsError | null {
    if (!rpId.trim()) return { key: 'PasskeyDomainRequired', args: [] };
    if (rpId !== rpId.trim().toLowerCase()) {
        return { key: 'PasskeyDomainLowerCase', args: [] };
    }
    if (IPV4.test(rpId) || IPV6.test(rpId)) {
        return { key: 'PasskeyDomainNotIp', args: [] };
    }
    if (
        HOST_LABELS.test(rpId) &&
        (rpId.includes('.') || rpId === 'localhost')
    ) {
        return null;
    }
    return { key: 'PasskeyDomainNotHost', args: [] };
}

function parseOrigin(origin: string): URL | null {
    try {
        const url = new URL(origin);
        return url.origin.toLowerCase() ===
            origin.replace(/\/+$/, '').toLowerCase()
            ? url
            : null;
    } catch {
        return null;
    }
}

function onDomain(host: string, rpId: string) {
    const h = host.toLowerCase();
    return h === rpId || h.endsWith(`.${rpId}`);
}

export function validateOrigin(
    origin: string,
    rpId: string
): PasskeySettingsError | null {
    const url = parseOrigin(origin);
    if (!url || (url.protocol !== 'https:' && url.protocol !== 'http:')) {
        return { key: 'PasskeyOriginNotOrigin', args: [origin] };
    }
    if (!onDomain(url.hostname, rpId)) {
        return { key: 'PasskeyOriginOffDomain', args: [origin, rpId] };
    }
    const secure =
        url.protocol === 'https:' || url.hostname.toLowerCase() === 'localhost';
    return secure ? null : { key: 'PasskeyOriginNotHttps', args: [origin] };
}

export interface PasskeySettings {
    enabled: boolean;
    rpId: string;
    origins: string[];
}

/** Every reason these settings would be refused, empty when the server will take them. */
export function validatePasskeySettings({
    enabled,
    rpId,
    origins
}: PasskeySettings): PasskeySettingsError[] {
    if (!enabled && !rpId) return [];
    const rpError = validateRelyingPartyId(rpId);
    if (rpError) return [rpError];
    return origins
        .map((o) => validateOrigin(o, rpId))
        .filter((e): e is PasskeySettingsError => e !== null);
}

/** The origins the server lets present passkeys: the list given, or the domain itself over https. */
export function allowedOrigins({ rpId, origins }: PasskeySettings): string[] {
    if (origins.length > 0)
        return origins.map((o) => o.replace(/\/+$/, '').toLowerCase());
    return [`${rpId === 'localhost' ? 'http' : 'https'}://${rpId}`];
}

/** One origin per line, blanks dropped. */
export function parseOriginList(text: string): string[] {
    return text
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean);
}
