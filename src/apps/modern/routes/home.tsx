import React, { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';

import { clearBackdrop } from 'components/backdrop/backdrop';
import Page from 'components/Page';
import globalize from 'lib/globalize';
import { BaseItemKind } from 'lib/tesserafin-sdk';
import { Tabs, type TabItem } from 'ui';

import FavoritesTab from '../features/home/components/FavoritesTab';
import HomeTab from '../features/home/components/HomeTab';
import WatchlistTab from '../features/home/components/WatchlistTab';
import { useHomeReturnPosition } from '../features/home/hooks/useHomeReturnPosition';
import {
    homeTabIndexToParam,
    parseHomeTabIndex
} from '../features/home/utils/tabParam';

import '../features/home/components/HomeTabs.scss';

const tabId = (index: number) => `home-tab-${index}`;
const tabPanelId = (index: number) => `home-tabpanel-${index}`;

const Home = () => {
    const [searchParams, setSearchParams] = useSearchParams();
    const activeTab = parseHomeTabIndex(searchParams.get('tab'));
    const returnRoot = useHomeReturnPosition(activeTab);

    // Takes away the backdrop of the page the viewer comes from
    useEffect(() => {
        clearBackdrop();
    }, []);

    const tabItems: TabItem[] = [
        {
            id: tabId(0),
            label: globalize.translate('Home'),
            panelId: tabPanelId(0)
        },
        {
            id: tabId(1),
            label: globalize.translate('Favorites'),
            panelId: tabPanelId(1)
        },
        {
            id: tabId(2),
            label: globalize.translate('Watchlist'),
            panelId: tabPanelId(2)
        }
    ];

    const onTabChange = (index: number) => {
        searchParams.set('tab', homeTabIndexToParam(index));
        setSearchParams(searchParams);
    };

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
            <div ref={returnRoot}>
                <Tabs
                    className='rf-home-tabs'
                    items={tabItems}
                    value={activeTab}
                    onChange={onTabChange}
                />

                <div
                    role='tabpanel'
                    id={tabPanelId(0)}
                    aria-labelledby={tabId(0)}
                    hidden={activeTab !== 0}
                >
                    {activeTab === 0 && <HomeTab />}
                </div>
                <div
                    role='tabpanel'
                    id={tabPanelId(1)}
                    aria-labelledby={tabId(1)}
                    hidden={activeTab !== 1}
                >
                    {activeTab === 1 && <FavoritesTab />}
                </div>
                <div
                    role='tabpanel'
                    id={tabPanelId(2)}
                    aria-labelledby={tabId(2)}
                    hidden={activeTab !== 2}
                >
                    {activeTab === 2 && <WatchlistTab />}
                </div>
            </div>
        </Page>
    );
};

export default Home;
