import globalize from 'lib/globalize';
import type { PasskeyDto } from 'lib/tesserafin-sdk/generated/models/passkey-dto';

/** A passkey date, as the person reads dates. */
export function formatPasskeyDate(value: string | null | undefined): string {
    return value
        ? new Date(value).toLocaleDateString(undefined, { dateStyle: 'medium' })
        : '';
}

/** "Last used <date> on <device>", "Last used <date>" or "Never used". */
export function passkeyLastUse(passkey: PasskeyDto): string {
    if (!passkey.LastUsedAt) return globalize.translate('PasskeyNeverUsed');
    const date = formatPasskeyDate(passkey.LastUsedAt);
    return passkey.LastUsedDeviceName
        ? globalize.translate(
              'PasskeyLastUsed',
              date,
              passkey.LastUsedDeviceName
          )
        : globalize.translate('PasskeyLastUsedDate', date);
}

/** Model, date added and last use, in one line. */
export function describePasskey(passkey: PasskeyDto): string {
    return [
        passkey.Model,
        globalize.translate(
            'PasskeyCreatedOn',
            formatPasskeyDate(passkey.CreatedAt)
        ),
        passkeyLastUse(passkey)
    ]
        .filter(Boolean)
        .join(' · ');
}
