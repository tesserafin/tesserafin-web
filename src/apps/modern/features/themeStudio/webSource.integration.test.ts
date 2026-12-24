import { afterEach, describe, expect, it } from 'vitest';

import { validateManifest } from 'themes/platform/validateManifest';
import { PROTECTED_ATTRIBUTE } from 'themes/platform/attributes';
import { enterProtectedSurface } from 'themes/platform/protectedSurface';

import { packageStudio, readStudio } from './accountStudio';
import {
    createDraft,
    draftReducer,
    initHistory,
    withWebCss
} from './draftState';
import { buildOverlayCss, buildSourceCss } from './localThemeOverlay';
import { getOfficialSource } from './officialSources';

const glass = getOfficialSource('official.glass');
if (!glass) throw new Error('official.glass must be a startable source');

const draft = createDraft(glass, 'Source test', 'Local author');
const CSS =
    '[data-rf-slot="media-card"] { border-radius: 0; transition: transform 300ms; }';

describe('withWebCss', () => {
    it('adds the CSS, and leaves no trace of it once emptied', () => {
        const manifest = withWebCss(draft.manifest, CSS);
        expect(manifest.web).toEqual({ css: CSS });
        expect(validateManifest(manifest).issues).toEqual([]);
        expect(withWebCss(manifest, '  ')).toEqual(draft.manifest);
    });

    it('is one undoable draft change', () => {
        const history = draftReducer(initHistory(draft), {
            type: 'set-source-css',
            css: CSS
        });
        expect(history?.present.manifest.web?.css).toBe(CSS);
        expect(
            history && draftReducer(history, { type: 'undo' })?.present
        ).toBe(draft);
    });
});

describe('the local overlay', () => {
    const withCss = { ...draft, manifest: withWebCss(draft.manifest, CSS) };

    it('appends the compiled CSS under the draft scope, outside protected surfaces', () => {
        const css = buildOverlayCss(withCss, 'dark');
        expect(css).toContain(
            ':root[data-rf-local-theme="local.source-test"]:not([data-rf-protected]) [data-rf-slot="media-card"] {\n    border-radius: 0;\n}'
        );
        expect(css).toContain('@media (prefers-reduced-motion: no-preference)');
    });

    it('inserts nothing when the source no longer compiles', () => {
        const tampered = {
            ...draft,
            manifest: {
                ...draft.manifest,
                web: { css: '.x { color: red; }' }
            }
        };
        expect(buildSourceCss(tampered)).toBe('');
        expect(buildSourceCss(draft)).toBe('');
    });
});

describe('the account theme', () => {
    it('round-trips a draft with CSS through the account package', () => {
        const withCss = {
            ...draft,
            manifest: withWebCss(draft.manifest, CSS)
        };
        const studio = readStudio(packageStudio(withCss, 'dark'));
        expect(studio?.draft.manifest.web?.css).toBe(CSS);
    });

    it('refuses an account package whose CSS fails the compiler', () => {
        const raw = JSON.stringify({
            version: 1,
            mode: 'dark',
            draft: {
                ...draft,
                manifest: {
                    ...draft.manifest,
                    web: { css: 'body { display: none; }' }
                }
            }
        });
        expect(readStudio(raw)).toBeNull();
    });
});

describe('protected surfaces', () => {
    afterEach(() =>
        document.documentElement.removeAttribute(PROTECTED_ATTRIBUTE)
    );

    it('marks the document while any protected surface is mounted', () => {
        const leaveLogin = enterProtectedSurface();
        const leaveStudio = enterProtectedSurface();
        expect(document.documentElement.hasAttribute(PROTECTED_ATTRIBUTE)).toBe(
            true
        );
        leaveLogin();
        leaveLogin();
        expect(document.documentElement.hasAttribute(PROTECTED_ATTRIBUTE)).toBe(
            true
        );
        leaveStudio();
        expect(document.documentElement.hasAttribute(PROTECTED_ATTRIBUTE)).toBe(
            false
        );
    });
});
