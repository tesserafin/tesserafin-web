import type { ThemeDraft } from '../draftFormat';
import { loadAppliedDraft } from '../draftStorage';

/** The manifest of the draft applied on this device. */
export const appliedManifest = (): ThemeDraft['manifest'] | undefined =>
    JSON.parse(loadAppliedDraft() ?? 'null')?.draft.manifest;
