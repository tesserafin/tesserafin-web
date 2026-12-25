/** Inside the frame of the Studio: the theme being edited, again each time it changes. */

import type { ShownTheme } from 'themes/platform/contract';
import { showThemes } from 'themes/shownTheme';
import { PREVIEW_CHANGED, type StudioFrame } from 'themes/studioFrame';

import type { ThemeDraft } from './draftFormat';
import { compileTheme } from './ownThemes';

export function followStudio(frame: StudioFrame): void {
    let last: ShownTheme | undefined;
    const show = () => {
        if (!frame.rfPreview) return;
        const { draft, mode } = frame.rfPreview;
        const { release, ...theme } = compileTheme(draft as ThemeDraft, mode);
        const before = last;
        last = { ...theme, release };
        showThemes({ app: theme });
        // The words keep their typeface until the same one, given again, is ready.
        void document.fonts.ready.then(() => before?.release?.());
    };
    show();
    frame.addEventListener(PREVIEW_CHANGED, show);
    window.addEventListener('pagehide', () =>
        frame.removeEventListener(PREVIEW_CHANGED, show)
    );
}
