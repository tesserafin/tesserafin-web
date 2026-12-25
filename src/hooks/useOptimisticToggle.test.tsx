// @vitest-environment jsdom
import { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { useOptimisticToggle } from './useOptimisticToggle';

let root: Root;
let shown: boolean;
let toggle: () => void;
let answer: (saved: boolean) => void;

const Switch = () => {
    const [value, setValue] = useState(false);
    [shown, toggle] = useOptimisticToggle(
        value,
        (current) =>
            new Promise<void>((resolve, reject) => {
                answer = (saved) => {
                    if (saved) {
                        setValue(!current);
                        resolve();
                    } else reject(new Error('refused'));
                };
            })
    );
    return null;
};

beforeEach(async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    root = createRoot(document.createElement('div'));
    await act(async () => root.render(<Switch />));
});

afterEach(() => {
    act(() => root.unmount());
    vi.restoreAllMocks();
});

it('turns before the server has answered, and stays', async () => {
    await act(async () => toggle());
    expect(shown).toBe(true);
    await act(async () => answer(true));
    expect(shown).toBe(true);
});

it('turns back when it could not be saved', async () => {
    await act(async () => toggle());
    expect(shown).toBe(true);
    await act(async () => answer(false));
    expect(shown).toBe(false);
});
