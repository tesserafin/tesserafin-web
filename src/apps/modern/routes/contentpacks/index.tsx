import React, { type FC } from 'react';
import { useParams } from 'react-router-dom';

import Page from 'components/Page';
import globalize from 'lib/globalize';

import ContentPackBrowse from '../../features/contentPacks/components/ContentPackBrowse';
import ContentPackMosaic from '../../features/contentPacks/components/ContentPackMosaic';

/**
 * `/contentpacks` lists the packs, `/contentpacks/:packId` shows one. The identifier belongs to the
 * server: it is passed on as it is, never read.
 */
const ContentPacks: FC = () => {
    const { packId } = useParams<{ packId?: string }>();

    return (
        <Page
            id='contentPacksPage'
            className='mainAnimatedPage libraryPage'
            title={globalize.translate('ContentPacks')}
        >
            {packId ? <ContentPackBrowse /> : <ContentPackMosaic />}
        </Page>
    );
};

export default ContentPacks;
