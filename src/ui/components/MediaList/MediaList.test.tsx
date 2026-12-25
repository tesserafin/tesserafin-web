import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { MediaList, MediaRow } from './MediaList';

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
});
afterEach(() => {
    act(() => root.unmount());
    container.remove();
});

const draw = (row: React.ReactElement) =>
    act(() => root.render(<MediaList label='Tracks'>{row}</MediaList>));

it('goes somewhere, or does something, with one control', () => {
    draw(<MediaRow title='Pilot' href='#/details?id=1' />);
    expect(container.querySelector('a')?.getAttribute('href')).toBe(
        '#/details?id=1'
    );
    expect(container.querySelector('button')).toBeNull();

    const onSelect = vi.fn();
    draw(
        <MediaRow
            title='Opening'
            selectLabel='Play Opening'
            onSelect={onSelect}
        />
    );
    const button = container.querySelector('button');
    expect(button?.getAttribute('aria-label')).toBe('Play Opening');
    act(() => button?.click());
    expect(onSelect).toHaveBeenCalledOnce();
});

it('says which row plays, and which was watched', () => {
    draw(
        <MediaRow
            title='Opening'
            number={1}
            current='paused'
            played
            playedLabel='Watched'
        />
    );
    const row = container.querySelector('li');
    expect(row?.dataset.rfCurrent).toBe('paused');
    expect(row?.querySelector('[aria-current]')).not.toBeNull();
    expect(row?.querySelector('[aria-label="Watched"]')).not.toBeNull();
    // The bars take the place of the number.
    expect(row?.textContent).not.toContain('1');
});
