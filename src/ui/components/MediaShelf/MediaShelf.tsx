import React, { type FC, type ReactNode, type Ref } from 'react';

import type { ShelfRecipe } from 'themes/platform/contract';

import { SectionTitle } from '../SectionTitle/SectionTitle';

import './MediaShelf.scss';

/**
 * The three densities of the published contract. Exactly `presentation.page.home.shelfDensity`'s
 * vocabulary (`theme.schema.json` `$defs.pageRecipes.home.shelfDensity`), so a resolved recipe can
 * be handed to this prop without a translation table that could drift from the schema.
 */
export type MediaShelfDensity = 'compact' | 'comfortable' | 'spacious';

export interface MediaShelfProps {
    title: string;
    /** `lang` of the title when it is not in the interface language (a theme text slot's fallback). */
    titleLang?: string;
    /** Renders a "view all" link next to the title when set. */
    viewAllHref?: string;
    /** Label for the "view all" link; required together with `viewAllHref`. */
    viewAllLabel?: string;
    /** Maps to `--rf-spacing-*` gap/padding between cards. */
    density?: MediaShelfDensity;
    /** Only `row`, the default, scrolls sideways. */
    layout?: ShelfRecipe['layout'];
    /** `MediaCard` elements (or any content) to lay out in the horizontal scroller. */
    children: ReactNode;
    className?: string;
    id?: string;
    /** The horizontal scroll container, for a route that saves and restores a row's offset. */
    scrollerRef?: Ref<HTMLDivElement>;
    /** `list` when the children are `role=listitem` slots carrying their place in the set. */
    scrollerRole?: 'group' | 'list';
}

/**
 * Horizontal media shelf (RFC-0005 §6 `MediaShelf`) — section title, optional "view all" link, and
 * an accessible horizontal-scroll region for `MediaCard` children. No dependency on the legacy
 * `emby-scroller` element; scrolling is native `overflow-x` with optional scroll-snap. Public slot:
 * `data-rf-slot="media-shelf"`.
 */
export const MediaShelf: FC<MediaShelfProps> = ({
    title,
    titleLang,
    viewAllHref,
    viewAllLabel,
    density = 'comfortable',
    layout = 'row',
    children,
    className,
    id,
    scrollerRef,
    scrollerRole = 'group'
}) => {
    const classes = ['rf-media-shelf', className].filter(Boolean).join(' ');
    const headingId = id ? `${id}-heading` : undefined;

    return (
        <section
            className={classes}
            data-rf-slot='media-shelf'
            data-rf-shelf-layout={layout}
            id={id}
        >
            <div className='rf-media-shelf__header'>
                <SectionTitle
                    className='rf-media-shelf__title'
                    id={headingId}
                    lang={titleLang}
                >
                    {title}
                </SectionTitle>
                {viewAllHref && viewAllLabel && (
                    <a className='rf-media-shelf__view-all' href={viewAllHref}>
                        {viewAllLabel}
                    </a>
                )}
            </div>
            {/* biome-ignore lint/a11y/useAriaPropsSupportedByRole: `group` and `list` both take a name */}
            <div
                ref={scrollerRef}
                className={`rf-media-shelf__scroller rf-media-shelf__scroller--${density}`}
                role={scrollerRole}
                aria-labelledby={headingId}
            >
                {children}
            </div>
        </section>
    );
};

export default MediaShelf;
