import React from 'react';

import Favorites from '../features/home/components/Favorites';
import PersonalPage from '../features/home/components/PersonalPage';

const FavoritesPage = () => (
    <PersonalPage id='favoritesPage' title='Favorites'>
        <Favorites />
    </PersonalPage>
);

export default FavoritesPage;
