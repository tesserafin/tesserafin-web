import deepmerge from '@mui/utils/deepmerge';

import { opaqueSurfaces } from 'themes/platform/themeCss';
import type { TesserafinTokens, TokensOverride } from 'ui/tokens/types';

import type { ThemeDraft } from './draftFormat';

/** The tokens of a draft for someone who asked their system for less transparency (`themeCss.ts`). */
export function withoutTransparency({
    manifest: { profiles },
    tokens
}: ThemeDraft): TesserafinTokens {
    const overrides: (TokensOverride | undefined)[] = [
        { color: opaqueSurfaces(tokens.color) },
        profiles?.reducedTransparency,
        {
            blur: Object.fromEntries(
                Object.keys(tokens.blur).map((name) => [name, '0'])
            )
        }
    ];
    return overrides.reduce<TesserafinTokens>(
        (merged, override) => deepmerge(merged, override ?? {}),
        tokens
    );
}
