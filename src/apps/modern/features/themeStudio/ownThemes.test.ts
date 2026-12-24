// @vitest-environment jsdom
import { beforeEach, expect, it } from 'vitest';

import { packageStudio } from './accountStudio';
import { createDraft, withWebCss } from './draftState';
import {
    clearAppliedDraft,
    loadAppliedDraft,
    saveAppliedDraft
} from './draftStorage';
import { getOfficialSource } from './officialSources';
import { accountTheme, appliedTheme, compileTheme } from './ownThemes';

const glass = getOfficialSource('official.glass');
if (!glass) throw new Error('official.glass must be a startable source');
const copy = createDraft(glass, 'Source test', 'Local author');
const draft = {
    ...copy,
    manifest: withWebCss(
        copy.manifest,
        '[data-rf-slot="media-card"] { border-radius: 0; }'
    )
};
const SCOPE = '[data-rf-theme="own.local.source-test"]';

beforeEach(() => localStorage.clear());

it("builds someone's theme as the official ones are, under a name of its own", () => {
    const theme = compileTheme(draft, 'light');
    expect(theme).toMatchObject({
        id: 'own.local.source-test',
        mode: 'light',
        presentation: draft.manifest.presentation
    });
    // Its tokens, those of the light mode and of the profiles of Glass, then its own CSS.
    expect(theme.css).toContain(`${SCOPE} {\n    --rf-`);
    expect(theme.css).toContain(`${SCOPE}[data-rf-mode="light"]`);
    expect(theme.css).toContain(
        '@media (prefers-reduced-transparency: reduce)'
    );
    expect(theme.css).toContain(
        `:root${SCOPE}:not([data-rf-protected]) [data-rf-slot="media-card"] {\n    border-radius: 0;\n}`
    );
});

it('keeps the colours of a theme whose CSS is refused', () => {
    const { css } = compileTheme(
        { ...copy, manifest: { ...copy.manifest, web: { css: '.x {}' } } },
        'dark'
    );
    expect(css).toBe(compileTheme(copy, 'dark').css);
});

it('shows the draft applied here, compiled once until it is applied again', async () => {
    expect(await appliedTheme()).toBeUndefined();
    await saveAppliedDraft(draft, 'dark');
    const theme = await appliedTheme();
    expect(theme?.id).toBe('own.local.source-test');
    expect(await appliedTheme()).toBe(theme);

    await saveAppliedDraft(draft, 'light');
    expect(await appliedTheme()).toMatchObject({ mode: 'light' });

    clearAppliedDraft();
    expect(await appliedTheme()).toBeUndefined();
});

it('compiles a theme again after it was released', async () => {
    await saveAppliedDraft(draft, 'dark');
    const theme = await appliedTheme();
    theme?.release?.();
    expect(await appliedTheme()).not.toBe(theme);
});

it.each(['{{{', '[]', '{"version":1,"mode":"dark","draft":{}}'])(
    'shows nothing for the damaged record %s',
    async (raw) => {
        await saveAppliedDraft(draft, 'dark');
        const [key] = Object.keys(localStorage);
        localStorage.setItem(key, raw);
        expect(loadAppliedDraft()).toBe(raw);
        expect(await appliedTheme()).toBeUndefined();
        expect(await accountTheme(raw)).toBeUndefined();
    }
);

it('shows the theme an account published', async () => {
    expect(await accountTheme(packageStudio(draft, 'light'))).toMatchObject({
        id: 'own.local.source-test',
        mode: 'light'
    });
});
