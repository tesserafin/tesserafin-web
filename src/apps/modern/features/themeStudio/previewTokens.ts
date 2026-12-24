import deepmerge from '@mui/utils/deepmerge';

import { opaqueSurfaces } from 'themes/platform/themeCss';
import type { TesserafinTokens, TokensOverride } from 'ui/tokens/types';

import type { ThemeDraft } from './draftFormat';

const all = (group: object, value: string) =>
    Object.fromEntries(Object.keys(group).map((name) => [name, value]));

/** The tokens of a draft in a state that the page itself has from a media query (`themeCss.ts`). */
export function previewTokens(
    { manifest: { profiles = {} }, tokens }: ThemeDraft,
    state: Readonly<
        Record<'remote' | 'reducedTransparency' | 'reducedMotion', boolean>
    >
): TesserafinTokens {
    const overrides: (TokensOverride | undefined)[] = [
        ...(state.remote ? [profiles.remote] : []),
        ...(state.reducedTransparency
            ? [
                  { color: opaqueSurfaces(tokens.color) },
                  profiles.reducedTransparency,
                  { blur: all(tokens.blur, '0') }
              ]
            : []),
        ...(state.reducedMotion
            ? [
                  profiles.reducedMotion,
                  { motion: { duration: all(tokens.motion.duration, '0ms') } }
              ]
            : [])
    ];
    return overrides.reduce<TesserafinTokens>(
        (merged, override) => deepmerge(merged, override ?? {}),
        tokens
    );
}
