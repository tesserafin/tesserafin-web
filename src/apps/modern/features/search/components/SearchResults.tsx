import {
    type BaseItemDto,
    getItemImageUrl,
    type ImageType
} from 'lib/tesserafin-sdk';
import React, { type FC, useEffect, useMemo, useRef } from 'react';

import layoutManager from 'components/layoutManager';
import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';
import browser from 'scripts/browser';
import {
    EmptyState,
    ErrorState,
    LoadingState,
    MediaCard,
    MediaShelf,
    TabPanel,
    Tabs,
    usePresentation
} from 'ui';

import { type SearchScope, useSearch } from '../api/useSearch';
import type { Section } from '../types';
import {
    getRowImageAspect,
    type ImageUrlBuilder,
    toSearchCardProps
} from '../utils/searchCardProps';
import { useSearchCardActions } from './searchCardActions';
import { SearchSelectionBar, useSearchSelection } from './searchSelection';

const LONG_PRESS_MS = 550;
const RESULTS = 'rf-search-results';

const shelfId = ({ title }: Section) => `rf-search-${title}`;
const tabId = (kind = 'All') => `rf-search-tab-${kind}`;

/** The card under `target`, and its row and position, from the rendered shelves. */
const locateCard = (target: EventTarget | null, rows?: Section[]) => {
    const card = (target as HTMLElement | null)?.closest?.<HTMLElement>(
        '[data-rf-slot="media-card"]'
    );
    const shelf = card?.closest('[data-rf-slot="media-shelf"]');
    const section = rows?.find((row) => shelfId(row) === shelf?.id);
    if (!card?.parentElement || !section) return undefined;
    const index = Array.prototype.indexOf.call(
        card.parentElement.children,
        card
    );
    return { card, items: section.items, index, item: section.items[index] };
};

interface SearchResultsProps extends SearchScope {
    /** Nothing yet: suggestions are shown. */
    term: string;
    /** The one kind to show, all of it; a kind without an answer shows them all. */
    kind?: string;
    onKind: (kind?: string) => void;
    /** When only a library is searched. */
    onSearchEverywhere?: () => void;
}

const SearchResults: FC<SearchResultsProps> = ({
    parentId,
    collectionType,
    term,
    kind,
    onKind,
    onSearchEverywhere
}) => {
    const { data, isPending, isError, isPlaceholderData, refetch } = useSearch(
        { parentId, collectionType },
        term
    );
    const { api } = useApi();
    const { getActions, onContextMenu, runCommand } = useSearchCardActions();
    const selection = useSearchSelection();
    const density = usePresentation().page.home.shelfDensity;
    // As before: multi-select on desktop and mobile layouts, not on TV.
    const canSelect = !layoutManager.tv && !!term;
    // The click a mouse release sends right after a long press must not also open the card: only
    // that card's click, and only just after. A touch long press sends `contextmenu` and no click,
    // so a plain flag would eat the viewer's next tap.
    const swallowClick = useRef<{ id: string; until: number } | null>(null);
    const element = useRef<HTMLDivElement>(null);
    const searched = `${parentId ?? ''}|${collectionType ?? ''}|${term}`;

    const imageUrl = useMemo<ImageUrlBuilder | undefined>(
        () =>
            api &&
            ((itemId, imageType, tag) =>
                getItemImageUrl(api, itemId, imageType as ImageType, {
                    quality: 96,
                    tag
                })),
        [api]
    );

    const { cancel: cancelSelection, start: startSelection } = selection;
    // Read through a ref by the long-press listener, so a refetch landing mid-press does not
    // re-install it and drop the pending timer.
    const dataRef = useRef(data);
    dataRef.current = data;
    const hasResults = !!data?.length;
    // A selection belongs to one search: another query or scope ends it.
    useEffect(() => cancelSelection, [searched, cancelSelection]);

    // Long press, touch or mouse, starts selecting with the pressed card, as the old rows did.
    useEffect(() => {
        const container = element.current;
        if (!container || !hasResults || !canSelect) return;
        let timer: number | undefined;
        let origin = { x: 0, y: 0 };
        const clear = () => {
            window.clearTimeout(timer);
            timer = undefined;
        };
        const onDown = (event: PointerEvent) => {
            const id = locateCard(event.target, dataRef.current)?.item.Id;
            if (!id || event.button > 0) return;
            origin = { x: event.clientX, y: event.clientY };
            clear();
            timer = window.setTimeout(() => {
                timer = undefined;
                swallowClick.current = { id, until: Date.now() + 700 };
                startSelection(id);
            }, LONG_PRESS_MS);
        };
        const onMove = (event: PointerEvent) => {
            if (
                timer &&
                (Math.abs(event.clientX - origin.x) >= 5 ||
                    Math.abs(event.clientY - origin.y) >= 5)
            ) {
                clear();
            }
        };
        container.addEventListener('pointerdown', onDown);
        container.addEventListener('pointermove', onMove);
        container.addEventListener('pointerup', clear);
        container.addEventListener('pointercancel', clear);
        container.addEventListener('pointerleave', clear);
        return () => {
            clear();
            container.removeEventListener('pointerdown', onDown);
            container.removeEventListener('pointermove', onMove);
            container.removeEventListener('pointerup', clear);
            container.removeEventListener('pointercancel', clear);
            container.removeEventListener('pointerleave', clear);
        };
    }, [hasResults, canSelect, startSelection]);

    // TV remotes and keyboards send play/menu/record as `command` events on the focused card.
    useEffect(() => {
        const container = element.current;
        if (!container || !data) return;
        const onCommand = (event: Event) => {
            const found = locateCard(event.target, data);
            if (!found) return;
            const command = (event as CustomEvent<{ command: string }>).detail
                .command;
            if (runCommand(command, found.items, found.index, found.card)) {
                event.preventDefault();
                event.stopPropagation();
            }
        };
        container.addEventListener('command', onCommand);
        return () => container.removeEventListener('command', onCommand);
    }, [data, runCommand]);

    // The last search found nothing: it says nothing of this one.
    if (isPending || (isPlaceholderData && !data.length)) {
        return (
            <LoadingState
                variant='shelf'
                label={globalize.translate('Loading')}
            />
        );
    }

    if (isError) {
        return (
            <ErrorState
                title={globalize.translate('HeaderError')}
                message={globalize.translate('ErrorDefault')}
                retryLabel={globalize.translate('Retry')}
                onRetry={() => void refetch()}
            />
        );
    }

    if (!data.length) {
        return (
            <EmptyState
                title={
                    term
                        ? globalize.translate('SearchResultsEmpty', term)
                        : globalize.translate('MessageNoItemsAvailable')
                }
                actionLabel={globalize.translate('SearchEverywhere')}
                onAction={onSearchEverywhere}
            />
        );
    }

    const chosen = data.find((section) => section.title === kind);
    const shown = chosen ? [chosen] : data;
    const kinds = [undefined, ...data.map((section) => section.title)];
    const hasKinds = data.length > 1;
    const selected = selection.selected;

    return (
        <>
            {(hasKinds || canSelect) && (
                <div className='rf-search__bar'>
                    {hasKinds && (
                        <Tabs
                            aria-label={globalize.translate('Search')}
                            items={kinds.map((title) => ({
                                id: tabId(title),
                                label: globalize.translate(title ?? 'All'),
                                panelId: RESULTS
                            }))}
                            value={kinds.indexOf(chosen?.title)}
                            onChange={(index) => onKind(kinds[index])}
                        />
                    )}
                    {canSelect && (
                        <button
                            type='button'
                            data-rf-slot='button'
                            onClick={() => selection.start()}
                        >
                            {globalize.translate('Select')}
                        </button>
                    )}
                </div>
            )}
            {selected && (
                <SearchSelectionBar
                    selected={selected}
                    allIds={shown.flatMap((section) =>
                        section.items.flatMap((item) => item.Id ?? [])
                    )}
                    onCancel={selection.cancel}
                    onSelectAll={selection.selectAll}
                />
            )}
            <div ref={element}>
                <TabPanel
                    tab={tabId(chosen?.title)}
                    index={kinds.indexOf(chosen?.title)}
                    id={RESULTS}
                    className='rf-search__results'
                    role={hasKinds ? 'tabpanel' : 'group'}
                    aria-labelledby={
                        hasKinds ? tabId(chosen?.title) : undefined
                    }
                    aria-busy={isPlaceholderData}
                    onClickCapture={(event) => {
                        // The click that ends a long press must not also open the card.
                        const swallow = swallowClick.current;
                        swallowClick.current = null;
                        if (
                            swallow &&
                            Date.now() < swallow.until &&
                            locateCard(event.target, data)?.item.Id ===
                                swallow.id
                        ) {
                            event.preventDefault();
                            event.stopPropagation();
                        }
                    }}
                >
                    {shown.map((section) => {
                        const { items, title } = section;
                        const options = {
                            showTitle: true,
                            ...section.cardOptions
                        };
                        const aspect = getRowImageAspect(items, options);
                        return (
                            <MediaShelf
                                key={title}
                                id={shelfId(section)}
                                title={globalize.translate(title)}
                                density={density}
                                // Alone, there is room for all of it.
                                layout={shown.length > 1 ? 'row' : 'grid'}
                            >
                                {items.map((item, index) => (
                                    <MediaCard
                                        key={item.Id}
                                        {...toSearchCardProps(
                                            item,
                                            options,
                                            aspect,
                                            imageUrl,
                                            undefined,
                                            layoutManager.tv
                                        )}
                                        titleLines={2}
                                        actions={getActions(
                                            items,
                                            index,
                                            options
                                        )}
                                        selection={
                                            selected && item.Id
                                                ? {
                                                      selected:
                                                          selected.includes(
                                                              item.Id
                                                          ),
                                                      onToggle: () =>
                                                          selection.toggle(
                                                              item.Id!
                                                          )
                                                  }
                                                : undefined
                                        }
                                        onContextMenu={(event) => {
                                            // Touch: a long press selects, as before (Safari never
                                            // sends this, and has the pointer timer instead).
                                            if (
                                                browser.touch &&
                                                canSelect &&
                                                item.Id
                                            ) {
                                                event.preventDefault();
                                                startSelection(item.Id);
                                                return;
                                            }
                                            onContextMenu(items, index, event);
                                        }}
                                    />
                                ))}
                            </MediaShelf>
                        );
                    })}
                </TabPanel>
            </div>
        </>
    );
};

export default SearchResults;
