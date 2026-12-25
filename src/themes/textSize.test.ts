import { afterEach, expect, it } from 'vitest';

import { chooseTextSize, textSize } from './textSize';

afterEach(() => chooseTextSize('normal'));

it('keeps the size on this device, and says it to the styles', () => {
    chooseTextSize('large');
    expect(textSize()).toBe('large');
    expect(document.documentElement.dataset.rfTextSize).toBe('large');

    chooseTextSize('normal');
    expect(textSize()).toBe('normal');
    expect(document.documentElement.dataset.rfTextSize).toBeUndefined();
});

it('takes a size it does not know for the usual one', () => {
    localStorage.setItem('tesserafin.textSize', 'enormous');
    expect(textSize()).toBe('normal');
});
