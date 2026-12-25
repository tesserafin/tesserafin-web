import visuallyHidden from '@mui/utils/visuallyHidden';
import React, { useEffect } from 'react';

import { clearBackdrop } from 'components/backdrop/backdrop';
import Page from 'components/Page';
import globalize from 'lib/globalize';
import { BaseItemKind } from 'lib/tesserafin-sdk';

import HomeComposition from '../features/home/components/HomeComposition';
import { useHomeReturnPosition } from '../features/home/hooks/useHomeReturnPosition';

const Home = () => {
    const returnRoot = useHomeReturnPosition();

    // Takes away the backdrop of the page the viewer comes from
    useEffect(() => {
        clearBackdrop();
    }, []);

    return (
        <Page
            id='indexPage'
            className='mainAnimatedPage homePage libraryPage allLibraryPage'
            backDropType={[
                BaseItemKind.Movie,
                BaseItemKind.Series,
                BaseItemKind.Book
            ]}
        >
            <h1 style={visuallyHidden}>{globalize.translate('Home')}</h1>
            <div ref={returnRoot}>
                <HomeComposition />
            </div>
        </Page>
    );
};

export default Home;
