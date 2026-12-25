/** What the application draws for a theme: the theme's choices over the application's own. */

import type { Presentation, ThemeManifest } from './contract';

const SHELF = { layout: 'row', shape: 'theme' } as const;

/** What a theme that says nothing looks like. A choice of the vocabulary missing here is a type error. */
export const DEFAULT_PRESENTATION: Presentation = {
    surface: {
        variant: 'opaque',
        border: 'none',
        elevation: 'level1',
        scrollbar: 'thin'
    },
    control: { size: 'medium' },
    button: {
        shape: 'rounded',
        main: 'solid',
        second: 'tonal',
        edge: 'none',
        depth: 'flat',
        family: 'inherit',
        letters: 'normal',
        hover: 'tint',
        press: 'shrink'
    },
    iconButton: { shape: 'pill', fill: 'none' },
    field: { style: 'framed', shape: 'rounded', label: 'above' },
    toggle: {
        settings: 'boxes',
        shape: 'rounded',
        mark: 'check',
        switch: 'round'
    },
    overlay: {
        material: 'solid',
        shape: 'rounded',
        edge: 'none',
        depth: 'raised',
        veil: 'dim',
        dialog: 'center',
        phone: 'sheet',
        enter: 'grow',
        items: 'plain',
        family: 'inherit',
        letters: 'normal'
    },
    message: { place: 'corner', style: 'inverse', tooltip: 'inverse' },
    slider: { track: 'thin', ends: 'round', thumb: 'round', fill: 'solid' },
    link: { line: 'hover' },
    focus: { style: 'ring', place: 'apart' },
    list: {
        rows: 'plain',
        density: 'comfortable',
        highlight: 'tint',
        numbers: 'plain'
    },
    nowPlaying: {
        place: 'bar',
        material: 'surface',
        progress: 'edge',
        artwork: 'cover'
    },
    player: {
        place: 'edge',
        material: 'fade',
        play: 'row',
        line: 'above',
        title: 'top'
    },
    badge: {
        shape: 'pill',
        fill: 'solid',
        family: 'inherit',
        letters: 'normal'
    },
    icon: { shape: 'rounded', fill: 'solid', weight: 'regular' },
    avatar: { shape: 'pill' },
    progress: { ends: 'round', fill: 'solid', head: 'none' },
    motion: { page: 'slide', part: 'slide', artwork: 'carry', theme: 'fade' },
    loading: { style: 'ring' },
    mediaCard: {
        shape: 'rectangle',
        imageAspect: 'poster',
        titlePlacement: 'below',
        titleLines: 1,
        hoverEffect: 'lift',
        corners: 'medium',
        shadow: 'none',
        border: 'none',
        progress: 'bottom',
        family: 'inherit',
        letters: 'normal',
        badges: 'visible'
    },
    navigation: {
        place: 'header',
        phone: 'dock',
        side: 'start',
        items: 'both',
        mark: 'ink',
        shape: 'rounded',
        group: 'free',
        family: 'inherit',
        letters: 'normal'
    },
    tabs: {
        mark: 'line',
        shape: 'rounded',
        group: 'edge',
        family: 'inherit',
        letters: 'normal'
    },
    header: {
        anchor: 'fixed',
        search: 'button',
        density: 'compact',
        shape: 'bar',
        material: { rest: 'transparent', scrolled: 'surface' },
        separator: 'shadow',
        brand: { show: 'markAndName', size: 'medium', label: 'server' },
        layout: 'start',
        actions: { labels: 'icons' },
        overlap: 'none'
    },
    title: {
        letters: 'normal',
        size: 'medium',
        page: 'near',
        align: 'start',
        mark: 'none',
        spacing: 'normal'
    },
    grid: {
        library: 'medium',
        people: 'medium',
        episodes: 'medium',
        chapters: 'medium'
    },
    page: {
        margin: 'normal',
        home: {
            sections: [
                'libraries',
                'continueWatching',
                'nextUp',
                'latestMedia'
            ],
            featured: { words: 'over', height: 'tall' },
            shelfDensity: 'comfortable',
            backdrop: 'none',
            shelves: {
                continueWatching: SHELF,
                nextUp: SHELF,
                latestMedia: SHELF,
                libraries: SHELF
            }
        },
        library: {
            layout: 'grid',
            cardAspect: 'poster',
            filters: 'inline'
        },
        itemDetails: {
            hero: 'backdrop',
            backdrop: 'none',
            name: 'logo',
            facts: 'table',
            controls: 'form',
            people: 'cards',
            sections: [
                'overview',
                'mediaInfo',
                'nextUp',
                'episodes',
                'lyrics',
                'moreFrom',
                'cast',
                'schedule',
                'extras',
                'chapters',
                'related'
            ]
        },
        settings: { layout: 'list' },
        login: {
            layout: 'centered',
            users: 'cards'
        }
    }
};

/**
 * `chosen` over `defaults`, key by key: a key that has no default is dropped, and so is a value of
 * another type. The theme was checked when it was applied; this only keeps an edited browser record
 * from breaking a page. A value no style knows draws nothing of its own.
 */
function over<T>(defaults: T, chosen: unknown): T {
    if (Array.isArray(defaults)) {
        const kept = Array.isArray(chosen)
            ? new Set(chosen.filter((value) => typeof value === 'string'))
            : [];
        return [...kept].length ? ([...kept] as T) : defaults;
    }
    if (typeof defaults === 'object') {
        const record = (chosen ?? {}) as Record<string, unknown>;
        return Object.fromEntries(
            Object.entries(defaults as object).map(([key, value]) => [
                key,
                over(value, record[key])
            ])
        ) as T;
    }
    return typeof chosen === typeof defaults ? (chosen as T) : defaults;
}

/** What to draw for a theme. Always complete, even when the theme says nothing. */
export const resolvePresentation = ({
    presentation
}: Pick<ThemeManifest, 'presentation'>): Presentation =>
    over(DEFAULT_PRESENTATION, presentation);
