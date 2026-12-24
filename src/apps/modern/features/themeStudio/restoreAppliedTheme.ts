import {
    attachAppliedFiles,
    loadAppliedDraft,
    loadAppliedMode
} from './draftStorage';
import {
    applyLocalThemeOverlay,
    getAppliedLocalThemeId
} from './localThemeOverlay';

/**
 * Puts the applied local theme back after a page load. `userSettings.js` imports this at sign-in, only
 * when a theme is applied, so nobody else downloads the validators it needs.
 */
export async function restoreAppliedTheme(): Promise<void> {
    const applied = loadAppliedDraft();
    if (!applied) return;
    const withFiles = await attachAppliedFiles(applied);
    // The Studio may have applied or reverted a theme while the files were read.
    if (getAppliedLocalThemeId() || !loadAppliedDraft()) return;
    applyLocalThemeOverlay(withFiles, loadAppliedMode());
}
