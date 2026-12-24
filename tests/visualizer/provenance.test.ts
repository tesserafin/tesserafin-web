// @vitest-environment node
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

const DIR = resolve(
    dirname(fileURLToPath(import.meta.url)),
    '../../src/lib/onedrop'
);
const record = readFileSync(join(DIR, 'PROVENANCE.md'), 'utf8');

describe('vendored OneDrop module', () => {
    it.each(['onedrop_wasm_bg.wasm', 'onedrop_wasm.js'])(
        '%s matches PROVENANCE.md',
        (name) => {
            const file = readFileSync(join(DIR, name));
            const hash = createHash('sha256').update(file).digest('hex');
            expect(record).toContain(
                `| \`${name}\` | ${file.length} | \`${hash}\` |`
            );
        }
    );

    it('carries no builder path', () => {
        const wasm = readFileSync(join(DIR, 'onedrop_wasm_bg.wasm'));
        expect(wasm.includes('/home/')).toBe(false);
    });

    it('links no AGPL crate', () => {
        expect(record).not.toMatch(/\| AGPL/);
    });
});
