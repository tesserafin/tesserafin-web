import { opaqueColors } from 'ui/tokens/opaqueColors';

import type { ThemeDraft } from './draftFormat';

/** The colours of a draft as numbers, for the native clients: they have no CSS parser. */
export function portablePalette(draft: ThemeDraft, mode: 'dark' | 'light') {
    const colors = draft.tokens.color[mode] ?? draft.tokens.color.dark;
    const painted = opaqueColors(
        { ...colors },
        colors.background,
        mode === 'light' ? '#fff' : '#000'
    );
    return Object.fromEntries(
        Object.entries(painted).map(([name, [r, g, b]]) => [
            name,
            r * 65536 + g * 256 + b
        ])
    );
}
