import SearchIcon from '@mui/icons-material/Search';
import React, { type FC } from 'react';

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
                <SearchIcon />
            </button>
        </>
    );
    if (!onSearch) return <div className='rf-header-search'>{controls}</div>;
    return (
        <form
            className='rf-header-search'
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
