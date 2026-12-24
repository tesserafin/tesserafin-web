import { useMemo } from 'react';

import { getSelectableThemeEntries } from 'themes/registry';
import type { Theme } from 'types/webConfig';

/** The themes a picker offers, in the order of the registry (RFC-0005 §7.4). */
export function useThemes() {
    const themes = useMemo<Theme[]>(
        () =>
            getSelectableThemeEntries().map((entry) => ({
                id: entry.id,
                name: entry.name,
                color: entry.color,
                default: entry.default,
                experimental: entry.experimental
            })),
        []
    );

    const defaultTheme = useMemo(
        () => themes.find((theme) => theme.default),
        [themes]
    );

    return {
        themes,
        defaultTheme
    };
}
