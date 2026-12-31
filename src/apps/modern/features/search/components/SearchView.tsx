import visuallyHidden from '@mui/utils/visuallyHidden';
import React, { type FC } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useDebounceValue } from 'usehooks-ts';

import { useHomeReturnPosition } from 'apps/modern/features/home/hooks/useHomeReturnPosition';
import { useItem } from 'hooks/useItem';
import useSearchParam from 'hooks/useSearchParam';
import globalize from 'lib/globalize';
import type { CollectionType } from 'lib/tesserafin-sdk';

import SearchField from './SearchField';
import SearchResults from './SearchResults';
import SearchStatus from './SearchStatus';

import '../../library/components/LibraryView.scss';
import './Search.scss';

/** Long enough for the next letter, short enough to seem at once. */
const PAUSE_MS = 250;

/** The search of the whole server, or of the library named in the address. */
const SearchView: FC = () => {
    const [params, setParams] = useSearchParams();
    const parentId = params.get('parentId') || undefined;
    const collectionType = (params.get('collectionType') || undefined) as
        | CollectionType
        | undefined;
    const [query, setQuery] = useSearchParam('query');
    const [settled] = useDebounceValue(query.trim(), PAUSE_MS);
    const { data: library } = useItem(parentId);
    const root = useHomeReturnPosition('Search');

    const set = (names: Record<string, string | undefined>) =>
        setParams(
            (current) => {
                const next = new URLSearchParams(current);
                for (const [name, value] of Object.entries(names)) {
                    if (value) next.set(name, value);
                    else next.delete(name);
                }
                return next;
            },
            { replace: true }
        );
    const searchEverywhere = () =>
        set({ parentId: undefined, collectionType: undefined });

    return (
        <div
            ref={root}
            className='rf-library-view rf-search'
            data-rf-slot='library-composition'
        >
            <h1 style={visuallyHidden}>{globalize.translate('Search')}</h1>
            <SearchField
                query={query}
                onSearch={setQuery}
                library={parentId && library?.Name}
                onSearchEverywhere={searchEverywhere}
            />
            <SearchStatus
                parentId={parentId}
                collectionType={collectionType}
                term={query.trim() && settled}
            />
            <SearchResults
                parentId={parentId}
                collectionType={collectionType}
                // An emptied field has nothing to wait for.
                term={query.trim() && settled}
                kind={params.get('kind') ?? undefined}
                onKind={(kind) => set({ kind })}
                onSearchEverywhere={
                    parentId || collectionType ? searchEverywhere : undefined
                }
            />
        </div>
    );
};

export default SearchView;
