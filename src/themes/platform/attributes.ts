import type { Presentation } from './contract';

/** On `<html>` while a protected surface is shown: see `protectedSurface.ts`. */
export const PROTECTED_ATTRIBUTE = 'data-rf-protected';

const kebab = (key: string) =>
    key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

/** `['mediaCard', 'titleLines']` is `media-card-title-lines`. */
export const attributeOf = (path: readonly string[]): string =>
    path.map(kebab).join('-');

/**
 * Every choice of a theme as an attribute, so that a style can follow it wherever it is:
 * `data-rf-surface-variant='glass'`, `data-rf-page-home-shelf-density='compact'`. An ordered list
 * is not a choice a style can follow, and is left out.
 */
export function presentationAttributes(
    presentation: Presentation
): Record<string, string> {
    const attributes: Record<string, string> = {};
    const visit = (value: unknown, path: string[]) => {
        if (Array.isArray(value)) return;
        if (value && typeof value === 'object') {
            for (const [key, child] of Object.entries(value)) {
                visit(child, [...path, key]);
            }
        } else {
            attributes[`data-rf-${attributeOf(path)}`] = String(value);
        }
    };
    visit(presentation, []);
    return attributes;
}
