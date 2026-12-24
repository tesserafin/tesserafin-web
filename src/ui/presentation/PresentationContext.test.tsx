// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
    MANIFEST_THEME_IDS,
    getManifestForThemeId
} from 'themes/platform/manifests';
import { DEFAULT_PRESENTATION } from 'themes/platform/resolvePresentation';
import { THEME_REGISTRY, getThemeEntry } from 'themes/registry';
import { loadAppliedPresentation } from 'themes/platform/localPresentation';
import {
    clearAppliedPresentation,
    saveAppliedPresentation
} from 'themes/platform/localPresentationWrite';

import {
    PresentationProvider,
    usePresentationContext
} from './PresentationContext';

let container: HTMLDivElement;
let root: Root;

/** Renders whatever the context currently holds, as JSON, so a test can read it back. */
function Probe() {
    const value = usePresentationContext();
    return <output data-testid='probe'>{JSON.stringify(value)}</output>;
}

function read(): {
    presentation: typeof DEFAULT_PRESENTATION;
    fallbacks: { capability: string }[];
    activatable: boolean;
} {
    const text = container.querySelector('[data-testid="probe"]')?.textContent;
    if (!text) throw new Error('probe did not render');
    return JSON.parse(text);
}

beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    act(() => {
        root = createRoot(container);
    });
});

afterEach(() => {
    act(() => {
        root.unmount();
    });
    container.remove();
});

describe('PresentationProvider', () => {
    it('resolves the shipped manifest for an official theme', () => {
        act(() => {
            root.render(
                <PresentationProvider themeId='official.classic'>
                    <Probe />
                </PresentationProvider>
            );
        });
        const manifest = getManifestForThemeId('official.classic');
        expect(read().presentation.surface.variant).toBe(
            manifest?.presentation?.surface?.variant
        );
        expect(read().presentation.surface.variant).toBe('opaque');
    });

    it('gives a .light entry its parent theme presentation', () => {
        act(() => {
            root.render(
                <PresentationProvider themeId='official.glass.light'>
                    <Probe />
                </PresentationProvider>
            );
        });
        // `official.glass.light` is a second registry entry for the SAME theme — it renders Glass's
        // tokens, so it must render Glass's presentation too.
        expect(read().presentation.surface.variant).toBe('glass');
    });

    it('gives a legacy colour preset the platform default', () => {
        act(() => {
            root.render(
                <PresentationProvider themeId='blueradiance'>
                    <Probe />
                </PresentationProvider>
            );
        });
        // A legacy preset declares no presentation, and the honest answer to "what does it declare"
        // is the platform default rather than an invented manifest.
        expect(read().presentation).toEqual(DEFAULT_PRESENTATION);
    });

    it('gives an unknown theme id the platform default', () => {
        act(() => {
            root.render(
                <PresentationProvider themeId='not.a-theme'>
                    <Probe />
                </PresentationProvider>
            );
        });
        expect(read().presentation).toEqual(DEFAULT_PRESENTATION);
    });
});

describe('getManifestForThemeId', () => {
    it.each([
        ['official.classic', 'official.classic'],
        ['official.glass', 'official.glass'],
        ['official.glass.light', 'official.glass']
    ])('maps %s to the %s manifest', (themeId, manifestId) => {
        expect(getManifestForThemeId(themeId)?.id).toBe(manifestId);
    });

    it.each(['dark', 'light', 'appletv', 'blueradiance', 'purplehaze', 'wmc'])(
        'has no manifest for the legacy preset %s',
        (themeId) => {
            expect(getManifestForThemeId(themeId)).toBeUndefined();
        }
    );
});

describe('an applied Theme Studio draft', () => {
    const KEY = 'tesserafin.themeStudio.appliedPresentation';

    afterEach(() => {
        window.localStorage.removeItem(KEY);
    });

    it('wins over the official theme presentation', () => {
        window.localStorage.setItem(
            KEY,
            JSON.stringify({ surface: { variant: 'glass' } })
        );
        act(() => {
            root.render(
                <PresentationProvider themeId='official.classic'>
                    <Probe />
                </PresentationProvider>
            );
        });
        // Classic declares "opaque"; the applied draft asked for "glass". Applying a draft has to
        // change the presentation, or the Studio's controls would be preview-only.
        expect(read().presentation.surface.variant).toBe('glass');
    });

    it('still fills unstated keys from the platform default', () => {
        window.localStorage.setItem(
            KEY,
            JSON.stringify({ surface: { variant: 'glass' } })
        );
        act(() => {
            root.render(
                <PresentationProvider themeId='official.classic'>
                    <Probe />
                </PresentationProvider>
            );
        });
        expect(read().presentation.mediaCard).toEqual(
            DEFAULT_PRESENTATION.mediaCard
        );
    });

    it('is ignored when the stored record is not a plain object', () => {
        for (const bad of ['[]', '"x"', 'null', '{ not json']) {
            window.localStorage.setItem(KEY, bad);
            act(() => {
                root.render(
                    <PresentationProvider themeId='official.classic'>
                        <Probe />
                    </PresentationProvider>
                );
            });
            // Hand-edited or truncated storage must degrade to the theme's own presentation, never
            // throw on boot.
            expect(read().presentation.surface.variant).toBe('opaque');
        }
    });
});

describe('applying a draft takes effect without a reload', () => {
    const KEY = 'tesserafin.themeStudio.appliedPresentation';

    afterEach(() => {
        clearAppliedPresentation();
    });

    it('updates a mounted tree when Apply writes the record', () => {
        act(() => {
            root.render(
                <PresentationProvider themeId='official.classic'>
                    <Probe />
                </PresentationProvider>
            );
        });
        expect(read().presentation.surface.variant).toBe('opaque');

        // Exactly what Apply does — no remount, no reload, no theme-preference change.
        act(() => {
            saveAppliedPresentation({ surface: { variant: 'glass' } });
        });

        expect(read().presentation.surface.variant).toBe('glass');
    });

    it('reverts a mounted tree when the overlay is cleared', () => {
        window.localStorage.setItem(
            KEY,
            JSON.stringify({ surface: { variant: 'glass' } })
        );
        act(() => {
            root.render(
                <PresentationProvider themeId='official.classic'>
                    <Probe />
                </PresentationProvider>
            );
        });
        expect(read().presentation.surface.variant).toBe('glass');

        act(() => {
            clearAppliedPresentation();
        });

        expect(read().presentation.surface.variant).toBe('opaque');
    });

    it('does not re-render forever on an unchanged record', () => {
        // `useSyncExternalStore` compares snapshots with Object.is, and `loadAppliedPresentation`
        // parses JSON. Without the identity cache this would loop.
        window.localStorage.setItem(KEY, JSON.stringify({}));
        expect(loadAppliedPresentation()).toBe(loadAppliedPresentation());
    });
});

describe("the theme's choices on <html>", () => {
    const choice = (name: string) =>
        document.documentElement.getAttribute(`data-rf-${name}`);

    afterEach(() => {
        clearAppliedPresentation();
    });

    it('follow the active theme, at every depth', () => {
        act(() => {
            root.render(<PresentationProvider themeId='official.glass' />);
        });
        expect(choice('surface-variant')).toBe('glass');
        expect(choice('header-nav-style')).toBe('floating');
        expect(choice('page-home-shelves-next-up-layout')).toBe('row');

        act(() => {
            root.render(<PresentationProvider themeId='official.classic' />);
        });
        expect(choice('surface-variant')).toBe('opaque');
        expect(choice('header-nav-style')).toBe('plain');
        expect(choice('media-card-title-lines')).toBe('1');
    });

    it('follow an applied draft before the theme', () => {
        act(() => {
            root.render(<PresentationProvider themeId='official.classic' />);
        });
        act(() => {
            saveAppliedPresentation({ surface: { variant: 'glass' } });
        });
        expect(choice('surface-variant')).toBe('glass');
    });

    it('leave the document alone for a presentation within the page', () => {
        act(() => {
            root.render(
                <PresentationProvider
                    value={{ presentation: DEFAULT_PRESENTATION }}
                />
            );
        });
        expect(choice('surface-variant')).toBeNull();
    });

    it('go with the provider', () => {
        act(() => {
            root.render(<PresentationProvider themeId='official.glass' />);
        });
        act(() => {
            root.render(<></>);
        });
        expect(choice('surface-variant')).toBeNull();
    });
});

describe('manifest / registry parity', () => {
    it('every manifest still resolves through the registry', () => {
        // `getManifestForThemeId` keys on `tokenThemeId ?? id`. A registry rename would silently
        // orphan a manifest — the theme would keep its palette and quietly lose its presentation,
        // with nothing failing. This is what makes that impossible.
        for (const manifestId of MANIFEST_THEME_IDS) {
            expect(getThemeEntry(manifestId)).toBeDefined();
            expect(getManifestForThemeId(manifestId)?.id).toBe(manifestId);
        }
    });

    it('covers every official theme the registry offers', () => {
        // Any `official.*` entry must resolve to a manifest. A new official theme added to the
        // registry without one would fall back to the platform default and look like a design
        // decision rather than an omission.
        const officialIds = THEME_REGISTRY.filter((entry) =>
            entry.id.startsWith('official.')
        ).map((entry) => entry.id);
        expect(officialIds.length).toBeGreaterThan(0);
        for (const id of officialIds) {
            expect(getManifestForThemeId(id)).toBeDefined();
        }
    });
});
