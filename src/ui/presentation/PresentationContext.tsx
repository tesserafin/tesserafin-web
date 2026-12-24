import React, {
    createContext,
    useContext,
    useEffect,
    useMemo,
    useSyncExternalStore,
    type FC,
    type ReactNode
} from 'react';

/*
 * Imported from the specific modules rather than from `themes/platform`'s barrel. The barrel also
 * re-exports `validateManifest`, which imports `theme.schema.json` and the schema validator — real
 * dependencies of the Theme Studio's lazy chunk, and ~24 KB the MAIN bundle has no use for. A
 * barrel import here would have dragged all of it in for two functions.
 */
import type { ThemeTextSlots } from 'themes/platform/contract';
import {
    loadAppliedPresentation,
    subscribeAppliedPresentation
} from 'themes/platform/localPresentation';
import { getManifestForThemeId } from 'themes/platform/manifests';
import {
    PLATFORM_DEFAULT_PRESENTATION,
    resolvePresentation,
    type ResolvedPresentation
} from 'themes/platform/resolvePresentation';

/**
 * Makes the active theme's resolved presentation available to `src/ui` primitives (RFC-0007 §4.6).
 *
 * ## Why the default is the platform default, not "undefined"
 *
 * Every primitive must render correctly with no provider above it — a unit test, a Storybook-style
 * harness, or a legacy view mounted outside the modern tree. Defaulting to
 * {@link PLATFORM_DEFAULT_PRESENTATION} means "no provider" and "a theme that declares nothing"
 * produce the same, complete presentation, so a primitive never has to branch on whether it is
 * inside the app.
 *
 * ## Why the primitives read a context rather than the theme id
 *
 * A component that looked up the active theme and branched on it would be exactly the coupling
 * RFC-0007 §4.6 forbids: presentation would be decided per component, by name, and a new theme
 * would mean editing every component. Reading a resolved value means the components know the
 * *vocabulary* and never the *themes*.
 */
export interface PresentationContextValue {
    presentation: ResolvedPresentation;
    /**
     * THEME-A2 text slot layers, for a provider given `value` (the Theme Studio preview, tests).
     * The app root never sets it: `useSlotText` reads the applied draft's text itself, so the
     * start-up bundle carries none of it.
     */
    text?: readonly (ThemeTextSlots | null | undefined)[];
}

const DEFAULT_VALUE: PresentationContextValue = {
    presentation: PLATFORM_DEFAULT_PRESENTATION
};

const PresentationContext =
    createContext<PresentationContextValue>(DEFAULT_VALUE);

/**
 * Projects a recipe onto `<html>` as `data-rf-<prefix>-<key>`, returning a function that restores
 * exactly the prior state — the `themes/applyProfiles.ts` contract: an attribute that was absent
 * goes back to absent, never to the empty string. Kept this small because it ships in the main
 * bundle.
 */
const applyRecipeToRoot = (prefix: string, recipe: Record<string, string>) => {
    const root = document.documentElement;
    const previous: [string, string | null][] = [];
    for (const [key, value] of Object.entries(recipe)) {
        const name = `data-rf-${prefix}-${key}`;
        previous.push([name, root.getAttribute(name)]);
        root.setAttribute(name, value);
    }
    return () => {
        for (const [name, value] of previous) {
            if (value === null) root.removeAttribute(name);
            else root.setAttribute(name, value);
        }
    };
};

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

    const { variant, border, elevation, scrollbar, buttons } =
        resolved.presentation.surface;

    /*
     * The root provider also projects the resolved surface onto `<html>` (#145), so surfaces that
     * are not React primitives — the legacy first-run wizard — can take a theme's material from CSS
     * without reading a theme id. A provider given `value` (a Theme Studio preview, a test) is a
     * nested, local presentation and must never repaint the document behind it.
     */
    useEffect(() => {
        if (value) return;
        return applyRecipeToRoot('surface', {
            variant,
            border,
            elevation,
            scrollbar,
            buttons
        });
    }, [value, variant, border, elevation, scrollbar, buttons]);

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
export const usePresentation = (): ResolvedPresentation =>
    useContext(PresentationContext).presentation;

export default PresentationProvider;
