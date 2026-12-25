import type { StudioFrame } from 'themes/studioFrame';

import type { ThemeDraft } from '../draftFormat';

export const previewFrame = (container: HTMLElement) =>
    container.querySelector<StudioFrame>(
        '[data-testid="theme-studio-preview"]'
    );

/** The draft the page in the frame is told to show. */
export const previewed = (container: HTMLElement) =>
    previewFrame(container)?.rfPreview?.draft as ThemeDraft | undefined;
