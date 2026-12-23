import { expect, it } from 'vitest';

import { randomId } from './randomId';

it('gives 32 hex digits, different every time', () => {
    const ids = Array.from({ length: 100 }, randomId);

    expect(ids.every((id) => /^[0-9a-f]{32}$/.test(id))).toBe(true);
    expect(new Set(ids).size).toBe(ids.length);
});
