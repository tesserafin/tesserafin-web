import { BaseItemKind } from 'lib/tesserafin-sdk/generated/models/base-item-kind';
import { CollectionType } from 'lib/tesserafin-sdk/generated/models/collection-type';
import type { BaseItemDto } from 'lib/tesserafin-sdk/generated/models/base-item-dto';
import ArrowDropDown from '@mui/icons-material/ArrowDropDown';
import Bookmark from '@mui/icons-material/Bookmark';
import Favorite from '@mui/icons-material/Favorite';
import HomeIcon from '@mui/icons-material/Home';
// biome-ignore lint/style/noRestrictedImports: an item of the navigation, which has a look of its own.
import Button from '@mui/material/Button';
import Icon from '@mui/material/Icon';
import { Theme } from '@mui/material/styles';
import useMediaQuery from '@mui/material/useMediaQuery';
import React, { useCallback, useMemo, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';

import LibraryIcon from 'apps/modern/components/LibraryIcon';
import { isContentPackFirst } from 'apps/modern/utils/browsingPreference';
import { useAncestors } from 'apps/modern/features/libraries/hooks/api/useAncestors';
import {
    isDetailsPath,
    isLibraryPath
} from 'apps/modern/features/libraries/utils/path';
import { appRouter } from 'components/router/appRouter';
import { useUserViews } from 'hooks/api/useUserViews';
import { useApi } from 'hooks/useApi';
import { useWebConfig } from 'hooks/useWebConfig';
import globalize from 'lib/globalize';

import UserViewsMenu from './UserViewsMenu';

const MAX_USER_VIEWS_MD = 3;
const MAX_USER_VIEWS_LG = 5;
const MAX_USER_VIEWS_XL = 8;

const OVERFLOW_MENU_ID = 'user-view-overflow-menu';

const HOME_PATH = '/home';
const FAVORITES_PATH = '/favorites';
const WATCHLIST_PATH = '/watchlist';
const LIST_PATH = '/list';

const getCurrentUserView = (
    userViews: BaseItemDto[] | undefined,
    pathname: string,
    libraryId: string | null,
    collectionType: string | null
) => {
    const isUserViewPath =
        isDetailsPath(pathname) ||
        isLibraryPath(pathname) ||
        pathname === LIST_PATH;
    if (!isUserViewPath) return undefined;

    if (collectionType === CollectionType.Livetv) {
        return userViews?.find(
            ({ CollectionType: type }) => type === CollectionType.Livetv
        );
    }

    return userViews?.find(({ Id: id }) => id === libraryId);
};

export interface UserViewNavProps {
    /**
     * `horizontal` is the application bar's row: a few destinations, the rest behind "More".
     * `vertical` is the persistent column the `sidebar` and `rail` shells draw
     * (THEME-IDENTITY-1): it has the height to list every destination, so nothing overflows, and
     * it leads with Home because the column, unlike the bar, has no server button standing in for
     * it. The DESTINATIONS are the same in both: which libraries exist is library and
     * authorization state, never a presentation choice.
     */
    orientation?: 'horizontal' | 'vertical';
}

const UserViewNav = ({ orientation = 'horizontal' }: UserViewNavProps) => {
    const isVertical = orientation === 'vertical';
    const location = useLocation();
    const [searchParams] = useSearchParams();
    const itemId = searchParams.get('id') || undefined;
    const libraryId =
        searchParams.get('topParentId') || searchParams.get('parentId');
    const collectionType = searchParams.get('collectionType');
    const { menuLinks } = useWebConfig();

    const isExtraLargeScreen = useMediaQuery((t: Theme) =>
        t.breakpoints.up('xl')
    );
    const isLargeScreen = useMediaQuery((t: Theme) => t.breakpoints.up('lg'));
    const maxViews = useMemo(() => {
        if (isExtraLargeScreen) return MAX_USER_VIEWS_XL;
        if (isLargeScreen) return MAX_USER_VIEWS_LG;
        return MAX_USER_VIEWS_MD;
    }, [isExtraLargeScreen, isLargeScreen]);

    const { user } = useApi();
    const { data: userViews, isPending } = useUserViews({ userId: user?.Id });

    const packsLead = isContentPackFirst(user);

    const navItems = useMemo(
        () => [...(menuLinks || []), ...(userViews?.Items || [])],
        [menuLinks, userViews]
    );

    const { data: ancestors } = useAncestors({ itemId });

    const ancestorLibraryId = useMemo(() => {
        return (
            ancestors?.find(
                (ancestor) => ancestor.Type === BaseItemKind.CollectionFolder
            )?.Id || null
        );
    }, [ancestors]);

    const primaryNavItems = useMemo(() => {
        // If the number of nav items exceeds the max + 1, we put the excess items in the overflow menu.
        // We add 1 to prevent the overflow menu from showing only one item.
        if (!isVertical && navItems.length > maxViews + 1) {
            return navItems.slice(0, maxViews);
        }

        return navItems;
    }, [isVertical, maxViews, navItems]);

    const overflowNavItems = useMemo(
        () => navItems.slice(primaryNavItems?.length || 0),
        [primaryNavItems, navItems]
    );

    const [overflowAnchorEl, setOverflowAnchorEl] =
        useState<null | HTMLElement>(null);
    const isOverflowMenuOpen = Boolean(overflowAnchorEl);

    const onOverflowButtonClick = useCallback(
        (event: React.MouseEvent<HTMLElement>) => {
            setOverflowAnchorEl(event.currentTarget);
        },
        []
    );

    const onOverflowMenuClose = useCallback(() => {
        setOverflowAnchorEl(null);
    }, []);

    const currentUserView = useMemo(
        () =>
            getCurrentUserView(
                userViews?.Items,
                location.pathname,
                libraryId || ancestorLibraryId,
                collectionType
            ),
        [
            collectionType,
            libraryId,
            ancestorLibraryId,
            location.pathname,
            userViews
        ]
    );

    if (isPending) return null;

    /*
     * The current destination is announced, not only coloured: `aria-current="page"` on the link
     * a reader is on. The bar never said it, so a screen reader heard every destination alike.
     */
    const current = (isCurrent: boolean) =>
        isCurrent ? ('page' as const) : undefined;
    const isHome = location.pathname === HOME_PATH;
    const isFavorites = location.pathname === FAVORITES_PATH;
    const isWatchlist = location.pathname === WATCHLIST_PATH;

    return (
        <>
            {isVertical && (
                <Button
                    data-rf-slot='nav-item'
                    variant='text'
                    color={isHome ? 'primary' : 'inherit'}
                    aria-current={current(isHome)}
                    startIcon={<HomeIcon />}
                    component={Link}
                    to={HOME_PATH}
                >
                    <span className='rf-app-nav__label'>
                        {globalize.translate('Home')}
                    </span>
                </Button>
            )}

            {packsLead && (
                <Button
                    data-rf-slot='nav-item'
                    variant='text'
                    color='inherit'
                    startIcon={<Icon>widgets</Icon>}
                    component={Link}
                    to='contentpacks'
                >
                    <span className='rf-app-nav__label'>
                        {globalize.translate('ContentPacks')}
                    </span>
                </Button>
            )}

            <Button
                data-rf-slot='nav-item'
                variant='text'
                color={isFavorites ? 'primary' : 'inherit'}
                aria-current={current(isFavorites)}
                startIcon={<Favorite />}
                component={Link}
                to={FAVORITES_PATH}
            >
                <span className='rf-app-nav__label'>
                    {globalize.translate('Favorites')}
                </span>
            </Button>

            <Button
                data-rf-slot='nav-item'
                variant='text'
                color={isWatchlist ? 'primary' : 'inherit'}
                aria-current={current(isWatchlist)}
                startIcon={<Bookmark />}
                component={Link}
                to={WATCHLIST_PATH}
            >
                <span className='rf-app-nav__label'>
                    {globalize.translate('Watchlist')}
                </span>
            </Button>

            {primaryNavItems?.map((navItem) => {
                if ('url' in navItem) {
                    return (
                        <Button
                            data-rf-slot='nav-item'
                            key={navItem.name}
                            variant='text'
                            color='inherit'
                            startIcon={<Icon>{navItem.icon || 'link'}</Icon>}
                            component='a'
                            href={navItem.url}
                            target='_blank'
                            rel='noopener noreferrer'
                        >
                            <span className='rf-app-nav__label'>
                                {navItem.name}
                            </span>
                        </Button>
                    );
                }

                return (
                    <Button
                        data-rf-slot='nav-item'
                        key={navItem.Id}
                        variant='text'
                        color={
                            navItem.Id === currentUserView?.Id
                                ? 'primary'
                                : 'inherit'
                        }
                        aria-current={current(
                            navItem.Id === currentUserView?.Id
                        )}
                        startIcon={<LibraryIcon item={navItem} />}
                        component={Link}
                        to={appRouter
                            .getRouteUrl(navItem, {
                                context: navItem.CollectionType
                            })
                            .substring(1)}
                    >
                        <span className='rf-app-nav__label'>
                            {navItem.Name}
                        </span>
                    </Button>
                );
            })}

            {overflowNavItems && overflowNavItems.length > 0 && (
                <>
                    <Button
                        data-rf-slot='nav-item'
                        variant='text'
                        color='inherit'
                        endIcon={<ArrowDropDown />}
                        aria-controls={OVERFLOW_MENU_ID}
                        aria-haspopup='true'
                        onClick={onOverflowButtonClick}
                    >
                        {globalize.translate('ButtonMore')}
                    </Button>

                    <UserViewsMenu
                        anchorEl={overflowAnchorEl}
                        id={OVERFLOW_MENU_ID}
                        open={isOverflowMenuOpen}
                        onMenuClose={onOverflowMenuClose}
                        userViews={overflowNavItems}
                        selectedId={currentUserView?.Id}
                    />
                </>
            )}
        </>
    );
};

export default UserViewNav;
