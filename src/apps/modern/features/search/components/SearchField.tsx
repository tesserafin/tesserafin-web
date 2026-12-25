import CloseIcon from '@mui/icons-material/Close';
import SearchIcon from '@mui/icons-material/Search';
import React, { type FC, useRef } from 'react';
import { useNavigationType } from 'react-router-dom';

import layoutManager from 'components/layoutManager';
import globalize from 'lib/globalize';
import browser from 'scripts/browser';

import SearchKeys from './SearchKeys';

interface SearchFieldProps {
    query: string;
    onSearch: (query: string) => void;
    /** The library searched in, and how to leave it. */
    library?: string | null;
    onSearchEverywhere: () => void;
}

/** The one thing of the page: what one looks for, and where. */
const SearchField: FC<SearchFieldProps> = ({
    query,
    onSearch,
    library,
    onSearchEverywhere
}) => {
    const input = useRef<HTMLInputElement>(null);
    // Coming back to the results, the focus is on the one that was opened.
    const returning = useNavigationType() === 'POP' && !!query;

    const everywhere = globalize.translate('SearchEverywhere');
    const clear = globalize.translate('ClearSearch');

    return (
        <search className='rf-search__top'>
            <div className='rf-search__field' data-rf-slot='field'>
                <SearchIcon />
                {library && (
                    <button
                        type='button'
                        className='rf-search__scope'
                        data-rf-slot='button'
                        aria-label={`${library}: ${everywhere}`}
                        title={everywhere}
                        onClick={() => {
                            onSearchEverywhere();
                            input.current?.focus();
                        }}
                    >
                        {library}
                        <CloseIcon />
                    </button>
                )}
                <input
                    ref={input}
                    type='search'
                    enterKeyHint='search'
                    aria-label={globalize.translate('Search')}
                    placeholder={globalize.translate('Search')}
                    autoComplete='off'
                    maxLength={40}
                    // biome-ignore lint/a11y/noAutofocus: one comes to this page to write
                    autoFocus={!returning}
                    value={query}
                    onChange={(event) => onSearch(event.target.value)}
                    onKeyDown={(event) => {
                        // A phone puts its keyboard away: the results are under it.
                        if (event.key === 'Enter' && browser.touch)
                            event.currentTarget.blur();
                    }}
                />
                {query && (
                    <button
                        type='button'
                        data-rf-slot='icon-button'
                        aria-label={clear}
                        title={clear}
                        onClick={() => {
                            onSearch('');
                            input.current?.focus();
                        }}
                    >
                        <CloseIcon />
                    </button>
                )}
            </div>
            {layoutManager.tv && !browser.tv && (
                <SearchKeys onWrite={(change) => onSearch(change(query))} />
            )}
        </search>
    );
};

export default SearchField;
