import { expect, it } from 'vitest';

import { choiceAt, ESSENTIAL_CHOICES } from './Essentials';
import { toHex, withHex } from './TokenEditor';

it('asks for choices that a theme has', () => {
    for (const [, path] of ESSENTIAL_CHOICES)
        expect(choiceAt(path).type, path).toBe('choice');
});

it('changes a colour in the picker of the browser, and leaves how much one sees through it', () => {
    expect(toHex('#4fd1ff')).toBe('#4fd1ff');
    expect(toHex('#fff')).toBe('#ffffff');
    expect(toHex('rgba(22, 27, 38, 0.55)')).toBe('#161b26');
    expect(withHex('rgba(22, 27, 38, 0.55)', '#ff7a00')).toBe(
        'rgba(255, 122, 0, 0.55)'
    );
    expect(withHex('#4fd1ff', '#ff7a00')).toBe('#ff7a00');
});
