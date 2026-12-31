import globalize from 'lib/globalize';
import { AdoptionSource } from 'lib/tesserafin-sdk';

/** The port that each server listens on when nobody changed it. A text: a translated number gets separators. */
export const DEFAULT_PORT: Record<AdoptionSource, string> = {
    [AdoptionSource.Jellyfin]: '8096',
    [AdoptionSource.Plex]: '32400'
};

/** What is not only the name of the server in another place, such as how to get a key. */
export const PLEX_TEXTS: Readonly<Record<string, string>> = {
    LabelServerImportKey: 'LabelServerImportKeyPlex',
    ServerImportKeyHelp: 'ServerImportKeyHelpPlex',
    ServerImportFailureUnauthorized: 'ServerImportFailureUnauthorizedPlex',
    ServerImportFailureUnsupportedVersion:
        'ServerImportFailureUnsupportedVersionPlex',
    ServerImportFailureLimitExceeded: 'ServerImportFailureLimitExceededPlex',
    ServerImportRefusalKeyInvalid: 'ServerImportRefusalKeyInvalidPlex'
};

/** A text about the server that is read: `{0}` is its name, the values follow. */
export const sourceText = (
    source: AdoptionSource | undefined,
    key: string,
    ...values: (string | number)[]
): string =>
    globalize.translate(
        (source === AdoptionSource.Plex && PLEX_TEXTS[key]) || key,
        source ?? AdoptionSource.Jellyfin,
        ...values
    );
