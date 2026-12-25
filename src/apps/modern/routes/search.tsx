import React from 'react';

import Page from 'components/Page';
import globalize from 'lib/globalize';

import SearchView from '../features/search/components/SearchView';

const SearchPage = () => (
    <Page
        id='searchPage'
        title={globalize.translate('Search')}
        className='libraryPage'
    >
        <SearchView />
    </Page>
);

export default SearchPage;
