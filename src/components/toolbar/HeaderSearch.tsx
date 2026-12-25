import React, { type FC } from 'react';
import { Icon } from 'ui/components/Icon/Icon';

/** The Studio draws the same control without a route or a submittable form. */
const HeaderSearch: FC<{
    label: string;
    onSearch?: (query: string) => void;
}> = ({ label, onSearch }) => {
    const controls = (
        <>
            <input
                type='search'
                name='query'
                aria-label={label}
                placeholder={label}
                disabled={!onSearch}
            />
            <button type='submit' aria-label={label} disabled={!onSearch}>
                <Icon name='search' />
            </button>
        </>
    );
    if (!onSearch)
        return (
            <div className='rf-header-search' data-rf-slot='field'>
                {controls}
            </div>
        );
    return (
        <form
            className='rf-header-search'
            data-rf-slot='field'
            role='search'
            aria-label={label}
            onSubmit={(event) => {
                event.preventDefault();
                const value = new FormData(event.currentTarget).get('query');
                onSearch(typeof value === 'string' ? value.trim() : '');
            }}
        >
            {controls}
        </form>
    );
};

export default HeaderSearch;
