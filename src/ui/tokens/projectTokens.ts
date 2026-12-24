/**
 * Design tokens as `--rf-*` custom properties, the only form the interface reads them in. The
 * official themes go through here when the app is built, everything else when the app runs.
 *
 * A name is the path of its token: `typography.fontSize.lg` is `--rf-typography-font-size-lg`. There
 * are two exceptions. A colour drops its mode, because the modes of a theme are told apart by
 * selector: `color.dark.surfaceVariant` is `--rf-color-surface-variant`. And a blur also gives
 * `--rf-backdrop-filter-<key>`, because `blur(0)` still costs a layer of its own where `none` does
 * not.
 */

import type { TesserafinTokensOverride } from './profiles';

/** The `--rf-*` names and the values to write. */
export type CustomProperties = Record<string, string>;

/** `surfaceVariant` → `surface-variant`; `level2` stays `level2` (digits are not word breaks). */
const kebab = (segment: string): string =>
    segment.replace(/[A-Z]/g, (char) => `-${char.toLowerCase()}`);

/** Every zero length is no filter at all, whatever its unit. */
const toBackdropFilter = (blur: string): string =>
    Number.parseFloat(blur) === 0 ? 'none' : `blur(${blur})`;

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value);

/** The custom properties of a set of tokens, whole or partial, in one mode. */
export const toCustomProperties = (
    override: TesserafinTokensOverride,
    mode: 'dark' | 'light' = 'dark'
): CustomProperties => {
    const properties: CustomProperties = {};

    /** Turns one leaf token (a resolved scalar at `path`) into its custom properties. */
    const addLeaf = (path: readonly string[], value: string): void => {
        if (path[0] === 'color') {
            if (path[1] === mode) {
                properties[`--rf-color-${kebab(path[2])}`] = value;
            }
            return;
        }

        properties[`--rf-${path.map(kebab).join('-')}`] = value;

        if (path[0] === 'blur' && path.length === 2) {
            properties[`--rf-backdrop-filter-${path[1]}`] =
                toBackdropFilter(value);
        }
    };

    const walk = (node: unknown, path: readonly string[]): void => {
        if (isPlainObject(node)) {
            for (const [key, value] of Object.entries(node)) {
                walk(value, [...path, key]);
            }
        } else if (node !== undefined && node !== null) {
            addLeaf(path, String(node));
        }
    };

    walk(override, []);
    return properties;
};

/** Writes the properties on an element, and returns what puts the element back as it was. */
export const applyCustomProperties = (
    element: HTMLElement,
    properties: CustomProperties
): (() => void) => {
    const previous = new Map<string, string>();

    for (const [name, value] of Object.entries(properties)) {
        previous.set(name, element.style.getPropertyValue(name));
        element.style.setProperty(name, value);
    }

    return () => {
        for (const [name, priorValue] of previous) {
            if (priorValue === '') {
                element.style.removeProperty(name);
            } else {
                element.style.setProperty(name, priorValue);
            }
        }
    };
};
