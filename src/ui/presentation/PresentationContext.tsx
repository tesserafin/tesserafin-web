import React, {
    createContext,
    useContext,
    useMemo,
    type FC,
    type ReactNode
} from 'react';

import type {
    Presentation,
    ShownTheme,
    ThemeTextSlots
} from 'themes/platform/contract';
import {
    DEFAULT_PRESENTATION,
    resolvePresentation
} from 'themes/platform/resolvePresentation';

/** What components read of the theme in code. Styles read it from the attributes of `<html>`. */
interface PresentationContextValue {
    presentation: Presentation;
    /** The theme's own words, where it has some. */
    text?: ThemeTextSlots;
}

/** With no provider above it, a component draws the application's own choices. */
const PresentationContext = createContext<PresentationContextValue>({
    presentation: DEFAULT_PRESENTATION
});

export interface PresentationProviderProps {
    theme: Pick<ShownTheme, 'presentation' | 'text'>;
    children?: ReactNode;
}

export const PresentationProvider: FC<PresentationProviderProps> = ({
    theme: { presentation, text },
    children
}) => {
    const value = useMemo(
        () => ({ presentation: resolvePresentation({ presentation }), text }),
        [presentation, text]
    );
    return (
        <PresentationContext.Provider value={value}>
            {children}
        </PresentationContext.Provider>
    );
};

/** Every choice of the theme. */
export const usePresentation = (): Presentation =>
    useContext(PresentationContext).presentation;

/** The theme's own words. */
export const useThemeText = (): ThemeTextSlots | undefined =>
    useContext(PresentationContext).text;
