import classic from '../../tesserafin-design/themes/classic/theme.json';
import tokens from '../../tesserafin-design/themes/classic/tokens.json';

/** Where the application keeps the draft applied on a device. */
export const APPLIED_KEY = 'tesserafin.themeStudio.applied';

/**
 * What `localStorage` holds on a device where these people applied, in the Theme Studio, a copy of
 * Classic with this presentation.
 */
export function ownTheme(
    presentation: unknown,
    userIds: string[]
): [key: string, value: string][] {
    const { id, version, name } = classic;
    const draft = {
        formatVersion: 1,
        kind: 'tesserafin-theme-draft',
        basedOn: { id, version, name },
        manifest: { ...classic, id: 'local.tests', presentation },
        tokens
    };
    return [
        [APPLIED_KEY, JSON.stringify({ version: 1, draft, mode: 'dark' })],
        ...userIds.map((user): [string, string] => [
            `${user}-appTheme`,
            'draft'
        ])
    ];
}
