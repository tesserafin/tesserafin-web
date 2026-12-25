import Button from 'ui/components/Button/Button';
import Typography from '@mui/material/Typography';
import React, { useEffect, useEffectEvent, useState } from 'react';

import { SECTIONS } from '../sections';
import { useInspector } from './StudioLayout';
import { t } from '../words';

const slots = (...names: string[]) =>
    names.map((name) => `[data-rf-slot="${name}"]`).join(', ');

/**
 * What opens which part of the form. The nearest match wins, so a card inside a grid opens the
 * settings of the cards, and the gap between two cards those of the grid.
 */
export const TARGETS: Readonly<Record<string, string>> = {
    nowPlaying: slots('now-playing'),
    avatar: slots('avatar', 'avatar-button'),
    icon: slots('icon'),
    iconButton: slots('icon-button', 'action-tile'),
    button: slots('button'),
    field: slots('field'),
    toggle: slots('checkbox', 'radio', 'switch'),
    slider: slots('slider'),
    badge: slots('badge'),
    progress: slots('progress'),
    mediaCard: slots('media-card'),
    list: slots('media-list'),
    tabs: slots('tabs'),
    title: slots('title'),
    navigation: slots('nav'),
    overlay: slots('dialog', 'menu', 'toast', 'tooltip'),
    header: '.MuiAppBar-root',
    grid: slots('media-grid'),
    'page.home': slots('home-composition'),
    'page.library': slots('library-composition'),
    'page.itemDetails': slots('item-details'),
    surface: slots('surface')
};
const ANY = Object.values(TARGETS).join(', ');
/** By what it can do, not by its class: a node of another document is of another `Element`. */
const targetOf = (node: EventTarget | null) =>
    (node as Element | null)?.closest?.<HTMLElement>(ANY) ?? null;

const HIGHLIGHT = `
[data-studio-highlight], [data-studio-highlight] * { cursor: crosshair !important; }
[data-studio-highlight] {
    outline: 3px solid white !important;
    outline-offset: -4px !important;
    box-shadow: inset 0 0 0 6px black !important;
}`;

/** One points at something in the application, and its settings open. */
export function ComponentPicker({
    page
}: {
    /** The document in the frame, once it is there. */
    page: Document | undefined;
}) {
    const inspector = useInspector();
    const [picking, setPicking] = useState(false);
    const open = (section: string) => {
        setPicking(false);
        inspector.edit(section);
    };
    const pick = useEffectEvent((node: HTMLElement | null) => {
        const section = Object.keys(TARGETS).find((key) =>
            node?.matches(TARGETS[key])
        );
        if (section) open(section);
    });
    const cancel = useEffectEvent(() => {
        setPicking(false);
        inspector.picker.current?.focus();
    });

    useEffect(() => {
        if (!picking) return;
        const stop = new AbortController();
        const { signal } = stop;
        const onKey = ({ key }: KeyboardEvent) => {
            if (key === 'Escape') cancel();
        };
        window.addEventListener('keydown', onKey, { signal });
        if (!page) return () => stop.abort();

        let hovered: HTMLElement | null = null;
        const highlight = (node: HTMLElement | null) => {
            if (hovered === node) return;
            hovered?.removeAttribute('data-studio-highlight');
            hovered = node;
            node?.setAttribute('data-studio-highlight', '');
        };
        const style = page.createElement('style');
        style.textContent = HIGHLIGHT;
        page.head.append(style);
        const always = { capture: true, signal };
        page.addEventListener('keydown', onKey, always);
        page.addEventListener(
            'pointerover',
            ({ target }) => highlight(targetOf(target)),
            always
        );
        // What one points at does nothing else.
        for (const type of ['pointerdown', 'mousedown', 'click'])
            page.addEventListener(
                type,
                (event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    if (type === 'click') pick(targetOf(event.target));
                },
                always
            );
        return () => {
            stop.abort();
            highlight(null);
            style.remove();
        };
    }, [page, picking]);

    return (
        <>
            <Button
                ref={inspector.picker}
                variant={picking ? 'contained' : 'outlined'}
                aria-pressed={picking}
                onClick={() => setPicking(!picking)}
            >
                {picking ? t('Cancel selection') : t('Pick component')}
            </Button>
            <select
                className='rf-theme-studio__jump'
                data-rf-slot='field'
                aria-label={t('Go to settings')}
                value=''
                onChange={(event) => open(event.target.value)}
            >
                <option disabled value=''>
                    {t('Go to settings…')}
                </option>
                {[...SECTIONS].map(([section, { label }]) => (
                    <option key={section} value={section}>
                        {t(label)}
                    </option>
                ))}
            </select>
            {picking && (
                <Typography role='status' variant='body2'>
                    {t(
                        'Select a component in the preview to edit its settings. Press Escape to cancel.'
                    )}
                </Typography>
            )}
        </>
    );
}
