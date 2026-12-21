import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

import { PUBLISHED_SLOTS } from './webSource';

const SRC = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

function sourceFiles(dir: string): string[] {
    return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const path = join(dir, entry.name);
        if (entry.isDirectory()) return sourceFiles(path);
        return /\.(tsx?|jsx?|html)$/.test(entry.name) &&
            !/\.test\./.test(entry.name)
            ? [path]
            : [];
    });
}

/** Every literal `data-rf-slot` value rendered anywhere in `src/`. */
function renderedSlots(): Set<string> {
    const slots = new Set<string>();
    const pattern =
        /data-rf-slot['"]?\s*[=:]\s*\{?\s*['"]([a-z][a-z0-9-]*)['"]/g;
    for (const file of sourceFiles(SRC)) {
        for (const match of readFileSync(file, 'utf8').matchAll(pattern))
            slots.add(match[1]);
    }
    return slots;
}

describe('PUBLISHED_SLOTS', () => {
    // A theme's CSS may only address published slots, so this list IS the selector surface of the
    // Web source layer. A slot rendered and not listed is unreachable by themes; a slot listed and
    // no longer rendered is a promise the app silently broke. Both are decisions to make on purpose.
    it('is exactly the set of slots the app renders', () => {
        expect([...PUBLISHED_SLOTS].sort()).toEqual(
            [...renderedSlots()].sort()
        );
    });
});
