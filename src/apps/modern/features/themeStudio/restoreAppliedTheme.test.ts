// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';

import { createDraft } from './draftState';
import { clearAppliedDraft, saveAppliedDraft } from './draftStorage';
import {
    clearLocalThemeOverlay,
    getAppliedLocalThemeId
} from './localThemeOverlay';
import { getOfficialSource } from './officialSources';
import { restoreAppliedTheme } from './restoreAppliedTheme';

function draft() {
    const source = getOfficialSource('official.classic');
    if (!source) throw new Error('official.classic missing');
    return createDraft(source, 'Mine', 'Someone');
}

const overlay = () =>
    document.getElementById('tesserafin-local-theme-overlay')?.textContent;

afterEach(() => {
    clearLocalThemeOverlay();
    clearAppliedDraft();
});

describe('restoreAppliedTheme', () => {
    it('puts the applied theme back in the mode it was applied in', async () => {
        const applied = draft();
        saveAppliedDraft(applied, 'light');
        await restoreAppliedTheme();
        expect(getAppliedLocalThemeId()).toBe('local.mine');
        expect(overlay()).toContain(
            `--rf-color-background: ${applied.tokens.color.light?.background}`
        );
    });

    it('does nothing without an applied theme, or once it has been reverted', async () => {
        await restoreAppliedTheme();
        expect(getAppliedLocalThemeId()).toBeNull();

        saveAppliedDraft(draft(), 'dark');
        const restoring = restoreAppliedTheme();
        clearAppliedDraft();
        await restoring;
        expect(getAppliedLocalThemeId()).toBeNull();
    });
});
