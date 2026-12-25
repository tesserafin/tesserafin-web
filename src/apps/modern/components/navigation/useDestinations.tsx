import Bookmark from '@mui/icons-material/Bookmark';
import Favorite from '@mui/icons-material/Favorite';
import Home from '@mui/icons-material/Home';
import Widgets from '@mui/icons-material/Widgets';
import Icon from '@mui/material/Icon';
import React, { useState } from 'react';
import { useLocation } from 'react-router-dom';

import { isContentPackFirst } from 'apps/modern/utils/browsingPreference';
import type { DestinationSection } from 'components/navigation/destinations';
import { appRouter } from 'components/router/appRouter';
import { useUserViews } from 'hooks/api/useUserViews';
import { useApi } from 'hooks/useApi';
import { useWebConfig } from 'hooks/useWebConfig';
import globalize from 'lib/globalize';
import type { BaseItemDto } from 'lib/tesserafin-sdk/generated/models/base-item-dto';
import { BaseItemKind } from 'lib/tesserafin-sdk/generated/models/base-item-kind';
import { CollectionType } from 'lib/tesserafin-sdk/generated/models/collection-type';

import { useAncestors } from '../../features/libraries/hooks/api/useAncestors';
import LibraryIcon from '../LibraryIcon';

const PLACES = ['contentpacks', 'home', 'favorites', 'watchlist'];

/** The destination one is at: a page of the navigation, or the library of what the page shows. */
function useCurrentDestination(libraries: BaseItemDto[]) {
    const { pathname, search } = useLocation();
    const params = new URLSearchParams(search);
    const [, page, id] = pathname.split('/');
    const itemId = (page === 'details' && params.get('id')) || undefined;
    const { data: ancestors, isPending } = useAncestors({ itemId });

    let found: string | null | undefined;
    if (PLACES.includes(page)) {
        found = page;
    } else if (page === 'library') {
        found = id;
    } else if (itemId) {
        found = ancestors?.find(
            ({ Type }) => Type === BaseItemKind.CollectionFolder
        )?.Id;
    } else if (
        page === 'livetv' ||
        params.get('collectionType') === CollectionType.Livetv
    ) {
        found = libraries.find(
            ({ CollectionType: type }) => type === CollectionType.Livetv
        )?.Id;
    } else {
        found = params.get('topParentId') ?? params.get('parentId');
    }

    // Until the library of a work is known, the place one comes from stays lit.
    const [known, setKnown] = useState(found);
    const current = itemId && isPending ? known : found;
    if (current !== known) setKnown(current);
    return current;
}

/**
 * Where one can go, in order, and where one is. Which places there are is the business of the server
 * and of the account, never of the theme.
 */
export function useDestinations(): DestinationSection[] {
    const { user } = useApi();
    const { menuLinks = [] } = useWebConfig();
    const { data: views } = useUserViews({ userId: user?.Id });
    const libraries = views?.Items ?? [];
    const here = useCurrentDestination(libraries);

    const place = (id: string, name: string, icon: React.ReactNode) => ({
        id,
        name: globalize.translate(name),
        icon,
        to: `/${id}`,
        current: here === id
    });

    const packs = [place('contentpacks', 'ContentPacks', <Widgets />)];
    const packsFirst = isContentPackFirst(user);

    return [
        {
            id: 'places',
            destinations: [
                ...(packsFirst ? packs : []),
                place('home', 'Home', <Home />),
                place('favorites', 'Favorites', <Favorite />),
                place('watchlist', 'Watchlist', <Bookmark />)
            ]
        },
        {
            id: 'links',
            destinations: menuLinks.map(({ name, icon, url }) => ({
                id: `${name} ${url}`,
                name,
                icon: <Icon>{icon ?? 'link'}</Icon>,
                href: url
            }))
        },
        {
            id: 'libraries',
            name: globalize.translate('HeaderLibraries'),
            destinations: libraries.map((library) => ({
                id: library.Id ?? '',
                name: library.Name ?? '',
                icon: <LibraryIcon item={library} />,
                to: appRouter
                    .getRouteUrl(library, { context: library.CollectionType })
                    .substring(1),
                current: here === library.Id
            }))
        },
        { id: 'packs', destinations: packsFirst ? [] : packs }
    ].filter(({ destinations }) => destinations.length > 0);
}
