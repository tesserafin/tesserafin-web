/** The first run, in order. This list is in the first load of the application; the pages are not. */
export const WIZARD_STEPS = [
    'start',
    'user',
    'library',
    'posters',
    'packs',
    'remoteaccess',
    'finish'
] as const;

export type WizardStepName = (typeof WIZARD_STEPS)[number];
