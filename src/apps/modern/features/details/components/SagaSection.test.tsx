import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('lib/globalize', () => ({
    default: {
        translate: (key: string, ...values: string[]) =>
            [key, ...values].join(' ')
    }
}));
vi.mock('../adapters/itemDetailsApi', () => ({
    scaledImageUrl: () => undefined
}));

import SagaSection from './SagaSection';

(
    globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const saga = {
    Name: 'Chaser Collection',
    Films: ['The Chase', 'Another Chase', 'Last Chase'].map((Name, index) => ({
        Id: `film-${index}`,
        ServerId: 'server',
        Name,
        ProductionYear: 2014 + index
    }))
};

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

const steps = () =>
    [...container.querySelectorAll('nav a')].map((link) => [
        link.getAttribute('rel'),
        link.textContent,
        link.getAttribute('href')
    ]);

describe('SagaSection', () => {
    it('leads to the film before and the film after', () => {
        act(() => root.render(<SagaSection itemId='film-1' saga={saga} />));
        expect(steps()).toEqual([
            [
                'prev',
                'SagaPrevious The Chase',
                '#/details?id=film-0&serverId=server'
            ],
            [
                'next',
                'SagaNext Last Chase',
                '#/details?id=film-2&serverId=server'
            ]
        ]);
        expect(container.textContent).toContain('Chaser Collection');
        expect(container.textContent).toContain('2015 · SagaThisFilm');
        expect(container.textContent).not.toContain('2014 · SagaThisFilm');
    });

    it('has nothing before the first film', () => {
        act(() => root.render(<SagaSection itemId='film-0' saga={saga} />));
        expect(steps().map(([rel]) => rel)).toEqual(['next']);
    });

    it('is not there without a saga', () => {
        act(() => root.render(<SagaSection itemId='film-0' saga={null} />));
        expect(container.childElementCount).toBe(0);
    });
});
