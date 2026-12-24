/**
 * Protected surfaces (RFC-0007 §7.2): the screens where trust is decided.
 *
 * Sign-in, passkeys, the Theme Studio and the administration dashboard set
 * {@link PROTECTED_ATTRIBUTE} on `<html>` while they are mounted, and every rule the Web source
 * compiler emits carries `:not([data-rf-protected])` at the root (`webSource.ts`). So while one of
 * these screens is on screen, no theme CSS applies anywhere in the document — not on the screen
 * itself and not on any ancestor that could hide or cover it. Tokens and presentation recipes still
 * apply: a protected screen keeps the theme's colours and type, it only loses the free CSS.
 *
 * The Theme Studio is on the list for recovery as much as for trust: a theme whose CSS breaks the
 * app can always be removed from a Studio that its CSS cannot reach.
 *
 * Kept apart from `webSource.ts` so the screens that call the hook do not pull the compiler into
 * their bundle.
 */

import { useLayoutEffect } from 'react';

import { PROTECTED_ATTRIBUTE } from './attributes';

let mounted = 0;

/** Marks the document as showing a protected surface. Counted, so nested surfaces compose. */
export function enterProtectedSurface(doc: Document = document): () => void {
    mounted++;
    doc.documentElement.setAttribute(PROTECTED_ATTRIBUTE, '');
    let left = false;
    return () => {
        if (left) return;
        left = true;
        mounted--;
        if (mounted === 0)
            doc.documentElement.removeAttribute(PROTECTED_ATTRIBUTE);
    };
}

/** Holds the document in its protected state from the first frame of the component to its last. */
export function useProtectedSurface(): void {
    useLayoutEffect(() => enterProtectedSurface(), []);
}
