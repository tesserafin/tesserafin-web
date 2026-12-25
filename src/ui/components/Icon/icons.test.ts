import fs from 'node:fs';
import { describe, expect, it } from 'vitest';

import icons from './icons.json';

const PAGES = fs
    .globSync('src/**/*.{js,ts,tsx,html}')
    .filter((file) => !file.includes('.test.'));
const NOT_ICONS = /^(material-icons|hide|autoSize|\w*[A-Z]\w*|[\w-]*-[\w-]*|)$/;

describe('the icons', () => {
    it('has every one the older pages name in a class', () => {
        const missing = PAGES.flatMap((file) =>
            [
                ...fs
                    .readFileSync(file, 'utf8')
                    .matchAll(
                        /class(?:Name)?=["']([^"'$]*material-icons[^"'$]*)["']/g
                    )
            ]
                .flatMap(([, names]) => names.split(/\s+/))
                .filter((name) => !NOT_ICONS.test(name) && !(name in icons))
                .map((name) => `${file}: ${name}`)
        );
        expect(missing).toEqual([]);
    });

    it('names no icon twice for want of a fill', () => {
        // `filled` says it: an outline of its own would not follow the theme.
        expect(
            Object.keys(icons).filter((name) =>
                /_(border|outlined)$/.test(name)
            )
        ).toEqual([]);
    });
});
