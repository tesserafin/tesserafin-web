/**
 * How much may move on this device: what its system says, less, or everything. The answer is one
 * attribute on `<html>`, `data-rf-reduced-motion`, and every style and script reads only that one.
 * `index.html` sets it before the first paint; this module keeps it right.
 */

export type MotionChoice = 'system' | 'less' | 'full';

const KEY = 'tesserafin.motion';
const ATTRIBUTE = 'data-rf-reduced-motion';

const system = window.matchMedia?.('(prefers-reduced-motion: reduce)');

export function motionChoice(): MotionChoice {
    const kept = localStorage.getItem(KEY);
    return kept === 'less' || kept === 'full' ? kept : 'system';
}

function apply(): void {
    const choice = motionChoice();
    document.documentElement.toggleAttribute(
        ATTRIBUTE,
        choice === 'less' || (choice === 'system' && Boolean(system?.matches))
    );
}

export function chooseMotion(choice: MotionChoice): void {
    if (choice === 'system') localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, choice);
    apply();
}

export const isMotionReduced = (): boolean =>
    document.documentElement.hasAttribute(ATTRIBUTE);

apply();
system?.addEventListener?.('change', apply);
