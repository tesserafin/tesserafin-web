/**
 * How large the text is on this device, beside what the theme says of it. One attribute on `<html>`,
 * `data-rf-text-size`, which `styles/fonts.scss` reads: every size follows the root's.
 * `index.html` sets it before the first paint.
 */

export const TEXT_SIZES = ['small', 'normal', 'large', 'larger'] as const;
export type TextSize = (typeof TEXT_SIZES)[number];

const KEY = 'tesserafin.textSize';
const ATTRIBUTE = 'data-rf-text-size';

export function textSize(): TextSize {
    const kept = localStorage.getItem(KEY);
    return TEXT_SIZES.find((size) => size === kept) ?? 'normal';
}

export function chooseTextSize(size: TextSize): void {
    if (size === 'normal') {
        localStorage.removeItem(KEY);
        document.documentElement.removeAttribute(ATTRIBUTE);
    } else {
        localStorage.setItem(KEY, size);
        document.documentElement.setAttribute(ATTRIBUTE, size);
    }
}
