import { useEffect, useState } from 'react';

import type { ShownTheme } from 'themes/platform/contract';

/** A theme from the Theme Studio, for a frame of its own: the one on the page is another copy. */
export function useOwnTheme(studio: string): ShownTheme | undefined {
    const [theme, setTheme] = useState<ShownTheme>();
    useEffect(() => {
        if (!studio) return undefined;
        let compiled: ShownTheme | undefined;
        let left = false;
        void (async () => {
            const { readTheme } = await import(
                'apps/modern/features/themeStudio/ownThemes'
            );
            if (left) return;
            compiled = readTheme(studio);
            setTheme(compiled);
        })().catch((error) =>
            console.warn('[appearance] could not read your own theme', error)
        );
        return () => {
            left = true;
            compiled?.release?.();
            setTheme(undefined);
        };
    }, [studio]);
    return theme;
}
