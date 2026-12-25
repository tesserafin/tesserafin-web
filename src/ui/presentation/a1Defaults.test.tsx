// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { MediaCard } from 'ui/components/MediaCard/MediaCard';
import { MediaGrid } from 'ui/components/MediaGrid/MediaGrid';
import { MediaShelf } from 'ui/components/MediaShelf/MediaShelf';
import { Tabs } from 'ui/components/Tabs/Tabs';
import { Title } from 'ui/components/Title/Title';
import type { ThemePresentation } from 'themes/platform/contract';

import { PresentationProvider } from './PresentationContext';

/**
 * THEME-A1 at the primitives: the theme supplies a DEFAULT, a call site that states its own value
 * keeps it, and a heading keeps its level and its words under every recipe.
 */

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    act(() => {
        root = createRoot(container);
    });
});

afterEach(() => {
    act(() => {
        root.unmount();
    });
    container.remove();
});

function renderWith(presentation: ThemePresentation, node: ReactNode) {
    act(() => {
        root.render(
            <PresentationProvider theme={{ presentation }}>
                {node}
            </PresentationProvider>
        );
    });
}

const noop = () => undefined;

describe('Title', () => {
    it('says what it is the title of, and keeps what the page gives it', () => {
        act(() => {
            root.render(
                <Title id='x' className='page-title' data-detail-heading='cast'>
                    Cast
                </Title>
            );
        });
        const heading = container.querySelector('h2');
        expect(heading?.textContent).toBe('Cast');
        expect(heading?.id).toBe('x');
        expect(heading?.className).toBe('page-title');
        expect({ ...heading?.dataset }).toEqual({
            detailHeading: 'cast',
            rfSlot: 'title',
            rfTitle: 'section'
        });
    });

    it.each([
        ['page', 'H1'],
        ['hero', 'H2'],
        ['section', 'H2'],
        ['dialog', 'H2'],
        ['group', 'H3']
    ] as const)('puts the title of a %s in an %s', (kind, tag) => {
        act(() => {
            root.render(<Title kind={kind}>Albums</Title>);
        });
        const heading = container.querySelector('[data-rf-slot="title"]');
        expect(heading?.tagName).toBe(tag);
        expect(heading?.getAttribute('data-rf-title')).toBe(kind);
    });

    it('is of the level a page asks for, whatever its kind', () => {
        act(() => {
            root.render(
                <Title kind='group' level={2}>
                    Albums
                </Title>
            );
        });
        expect(container.querySelector('h2')?.dataset.rfTitle).toBe('group');
    });

    it('is what MediaShelf titles itself with', () => {
        renderWith(
            {},
            <MediaShelf title='Next up' id='next'>
                <span />
            </MediaShelf>
        );
        const heading = container.querySelector('h2');
        expect(heading?.id).toBe('next-heading');
        expect(heading?.dataset.rfSlot).toBe('title');
    });
});

describe('MediaCard title lines', () => {
    const card = (titleLines?: 1 | 2 | 3) => (
        <MediaCard
            title='A long title'
            imageAspect='poster'
            titleLines={titleLines}
        />
    );
    const classes = () =>
        container.querySelector('[data-rf-slot="media-card"]')?.className ?? '';

    it('takes the theme default when the caller says nothing', () => {
        renderWith({ mediaCard: { titleLines: 3 } }, card());
        expect(classes()).toContain('rf-media-card--title-3');
    });

    it('keeps the caller value over the theme default, in both directions', () => {
        renderWith({ mediaCard: { titleLines: 3 } }, card(1));
        expect(classes()).not.toContain('rf-media-card--title-');
        renderWith({}, card(2));
        expect(classes()).toContain('rf-media-card--title-2');
    });

    it('draws one line by default, as before', () => {
        renderWith({}, card());
        expect(classes()).not.toContain('rf-media-card--title-');
    });
});

describe('Tabs style', () => {
    const tabs = (variant?: 'underline' | 'pills') => (
        <Tabs
            items={[{ id: 'a', label: 'A' }]}
            value={0}
            onChange={noop}
            variant={variant}
        />
    );
    const classes = () =>
        container.querySelector('[data-rf-slot="tabs"]')?.className ?? '';

    it('takes the theme default when the caller says nothing', () => {
        renderWith({ navigation: { tabs: 'pills' } }, tabs());
        expect(classes()).toContain('rf-tabs--pills');
    });

    it('keeps a stated variant', () => {
        renderWith({ navigation: { tabs: 'pills' } }, tabs('underline'));
        expect(classes()).toContain('rf-tabs--underline');
    });

    it('keeps the tablist contract under both', () => {
        renderWith({ navigation: { tabs: 'pills' } }, tabs());
        expect(container.querySelector('[role="tablist"]')).not.toBeNull();
        expect(
            container
                .querySelector('[role="tab"]')
                ?.getAttribute('aria-selected')
        ).toBe('true');
    });
});

describe('MediaGrid context sizes', () => {
    const grid = (context?: 'library' | 'people') => (
        <MediaGrid context={context} density='compact'>
            <span />
        </MediaGrid>
    );
    const size = () =>
        container.querySelector<HTMLElement>('[data-rf-slot="media-grid"]')
            ?.dataset.rfGridSize;

    it('sizes a grid by its context only', () => {
        renderWith(
            { grid: { people: 'large', library: 'small' } },
            grid('people')
        );
        expect(size()).toBe('large');
        renderWith(
            { grid: { people: 'large', library: 'small' } },
            grid('library')
        );
        expect(size()).toBe('small');
    });

    it('adds nothing at medium or without a context, so the layout is as before', () => {
        renderWith({}, grid('library'));
        expect(size()).toBeUndefined();
        renderWith({ grid: { library: 'large' } }, grid());
        expect(size()).toBeUndefined();
    });

    it('keeps the density the caller (the user toggle) chose', () => {
        renderWith({ grid: { library: 'large' } }, grid('library'));
        expect(
            container.querySelector('[data-rf-slot="media-grid"]')?.className
        ).toContain('rf-media-grid--compact');
    });
});
