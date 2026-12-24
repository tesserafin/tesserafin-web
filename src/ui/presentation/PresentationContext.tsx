import React, {
    createContext,
    useContext,
    useLayoutEffect,
    useMemo,
    useSyncExternalStore,
    type FC,
    type ReactNode
} from 'react';

import { presentationAttributes } from 'themes/platform/attributes';
import type { Presentation, ThemeTextSlots } from 'themes/platform/contract';
import {
    loadAppliedPresentation,
    subscribeAppliedPresentation
} from 'themes/platform/localPresentation';
import { getManifestForThemeId } from 'themes/platform/manifests';
import {
    DEFAULT_PRESENTATION,
    resolvePresentation
} from 'themes/platform/resolvePresentation';

/**
 * The active theme's choices, for the components that need them in code. With no provider above it, a
 * component draws the application's own choices.
 */
export interface PresentationContextValue {
    presentation: Presentation;
    /**
     * THEME-A2 text slot layers, for a provider given `value` (the Theme Studio preview, tests).
     * The app root never sets it: `useSlotText` reads the applied draft's text itself, so the
     * start-up bundle carries none of it.
     */
    text?: readonly (ThemeTextSlots | null | undefined)[];
}

const DEFAULT_VALUE: PresentationContextValue = {
    presentation: DEFAULT_PRESENTATION
};

const PresentationContext =
    createContext<PresentationContextValue>(DEFAULT_VALUE);

export interface PresentationProviderProps {
    /** Registry theme id, e.g. `official.classic`. A theme with no manifest yields the default. */
    themeId?: string;
    /** Escape hatch for previews and tests that resolve a presentation themselves. */
    value?: PresentationContextValue;
    children?: ReactNode;
}

export const PresentationProvider: FC<PresentationProviderProps> = ({
    themeId,
    value,
    children
}) => {
    /*
     * Subscribed, not read once. Apply is imperative — it mutates `document.head` and
     * `localStorage`, and it deliberately leaves the user's saved theme preference alone, so
     * `themeId` does not change either. Reading at mount would mean the tokens changed instantly
     * and the presentation only on the next full page load, which is the preview-only state this
     * binding exists to remove.
     *
     * `getServerSnapshot` returns `null` because there is no applied draft during SSR/prerender:
     * it is a purely local, per-browser choice.
     */
    const localPresentation = useSyncExternalStore(
        subscribeAppliedPresentation,
        loadAppliedPresentation,
        () => null
    );

    const resolved = useMemo<PresentationContextValue>(() => {
        if (value) return value;

        // A locally applied Theme Studio draft wins over the official theme's manifest, because
        // that is what "Apply" means. It is a presentation-only record rather than the whole draft
        // (see `themes/platform/localPresentation.ts`), so reading it here costs no bundle.
        const presentation =
            localPresentation ??
            (themeId
                ? getManifestForThemeId(themeId)?.presentation
                : undefined);
        return presentation
            ? { presentation: resolvePresentation({ presentation }) }
            : DEFAULT_VALUE;
    }, [themeId, value, localPresentation]);

    // Styles follow the theme's choices from `<html>`. A provider given `value` is a presentation
    // within the page, and must not repaint the document around it.
    useLayoutEffect(() => {
        if (value) return;
        const root = document.documentElement;
        const attributes = presentationAttributes(resolved.presentation);
        for (const [name, choice] of Object.entries(attributes)) {
            root.setAttribute(name, choice);
        }
        return () => {
            for (const name of Object.keys(attributes)) {
                root.removeAttribute(name);
            }
        };
    }, [value, resolved]);

    return (
        <PresentationContext.Provider value={resolved}>
            {children}
        </PresentationContext.Provider>
    );
};

/** The full context value. */
export const usePresentationContext = (): PresentationContextValue =>
    useContext(PresentationContext);

/** Just the resolved presentation — what a primitive almost always wants. */
export const usePresentation = (): Presentation =>
    useContext(PresentationContext).presentation;

export default PresentationProvider;
