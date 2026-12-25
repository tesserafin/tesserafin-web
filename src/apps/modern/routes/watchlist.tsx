import React from 'react';

import PersonalPage from '../features/home/components/PersonalPage';
import Watchlist from '../features/home/components/Watchlist';

const WatchlistPage = () => (
    <PersonalPage id='watchlistPage' title='Watchlist'>
        <Watchlist />
    </PersonalPage>
);

export default WatchlistPage;
