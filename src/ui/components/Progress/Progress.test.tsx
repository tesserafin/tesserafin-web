import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { Progress } from './Progress';

describe('Progress', () => {
    let container: HTMLDivElement;
    let root: Root;

    beforeEach(() => {
        container = document.createElement('div');
        document.body.appendChild(container);
        root = createRoot(container);
    });

    afterEach(() => {
        act(() => root.unmount());
        container.remove();
    });

    const draw = (element: React.ReactElement) => {
        act(() => root.render(element));
        return container.querySelector<HTMLElement>(
            '[data-rf-slot="progress"]'
        )!;
    };

    it('says what moves on, and how far it is', () => {
        const bar = draw(<Progress label='Scan' value={41.5} buffer={80} />);

        expect(bar.getAttribute('role')).toBe('progressbar');
        expect(bar.getAttribute('aria-label')).toBe('Scan');
        expect(bar.getAttribute('aria-valuenow')).toBe('42');
        expect(bar.style.getPropertyValue('--rf-progress-at')).toBe('0.415');
        expect(bar.style.getPropertyValue('--rf-progress-to')).toBe('0.8');
        expect(bar.hasAttribute('data-rf-busy')).toBe(false);
    });

    it('gives no number when nobody knows how long it takes', () => {
        const bar = draw(<Progress label='Backup' />);

        expect(bar.hasAttribute('aria-valuenow')).toBe(false);
        expect(bar.hasAttribute('data-rf-busy')).toBe(true);
    });

    it('stays within its track', () => {
        const bar = draw(<Progress label='Scan' value={130} />);

        expect(bar.style.getPropertyValue('--rf-progress-at')).toBe('1');
    });
});
