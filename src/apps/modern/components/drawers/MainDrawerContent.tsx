import Bookmark from '@mui/icons-material/Bookmark';
import Favorite from '@mui/icons-material/Favorite';
import Home from '@mui/icons-material/Home';
import Divider from '@mui/material/Divider';
import Icon from '@mui/material/Icon';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import ListSubheader from '@mui/material/ListSubheader';
import React from 'react';

import { isContentPackFirst } from 'apps/modern/utils/browsingPreference';
import ListItemLink from 'components/ListItemLink';
import { appRouter } from 'components/router/appRouter';
import { useUserViews } from 'hooks/api/useUserViews';
import { useApi } from 'hooks/useApi';
import { useWebConfig } from 'hooks/useWebConfig';
import globalize from 'lib/globalize';

import LibraryIcon from '../LibraryIcon';
import DrawerHeaderLink from './DrawerHeaderLink';

const MainDrawerContent = () => {
    const { user } = useApi();
    const { data: userViewsData } = useUserViews({ userId: user?.Id });
    const userViews = userViewsData?.Items || [];
    const webConfig = useWebConfig();

    const packsLead = isContentPackFirst(user);
    const contentPacksItem = (
        <ListItem disablePadding>
            <ListItemLink to='/contentpacks'>
                <ListItemIcon>
                    <Icon>collections_bookmark</Icon>
                </ListItemIcon>
                <ListItemText primary={globalize.translate('ContentPacks')} />
            </ListItemLink>
        </ListItem>
    );

    return (
        <>
            {/* MAIN LINKS */}
            <List sx={{ paddingTop: 0 }}>
                <ListItem disablePadding>
                    <DrawerHeaderLink />
                </ListItem>
                {packsLead && contentPacksItem}
                <ListItem disablePadding>
                    <ListItemLink to='/home'>
                        <ListItemIcon>
                            <Home />
                        </ListItemIcon>
                        <ListItemText primary={globalize.translate('Home')} />
                    </ListItemLink>
                </ListItem>
                <ListItem disablePadding>
                    <ListItemLink to='/favorites'>
                        <ListItemIcon>
                            <Favorite />
                        </ListItemIcon>
                        <ListItemText
                            primary={globalize.translate('Favorites')}
                        />
                    </ListItemLink>
                </ListItem>
                <ListItem disablePadding>
                    <ListItemLink to='/watchlist'>
                        <ListItemIcon>
                            <Bookmark />
                        </ListItemIcon>
                        <ListItemText
                            primary={globalize.translate('Watchlist')}
                        />
                    </ListItemLink>
                </ListItem>
                {!packsLead && contentPacksItem}
            </List>

            {/* CUSTOM LINKS */}
            {!!webConfig.menuLinks && webConfig.menuLinks.length > 0 && (
                <>
                    <Divider />
                    <List>
                        {webConfig.menuLinks.map((menuLink) => (
                            <ListItem
                                key={`${menuLink.name}_${menuLink.url}`}
                                disablePadding
                            >
                                <ListItemButton
                                    component='a'
                                    href={menuLink.url}
                                    target='_blank'
                                    rel='noopener noreferrer'
                                >
                                    <ListItemIcon>
                                        <Icon>{menuLink.icon ?? 'link'}</Icon>
                                    </ListItemIcon>
                                    <ListItemText primary={menuLink.name} />
                                </ListItemButton>
                            </ListItem>
                        ))}
                    </List>
                </>
            )}

            {/* LIBRARY LINKS */}
            {userViews.length > 0 && (
                <>
                    <Divider />
                    <List
                        aria-labelledby='libraries-subheader'
                        subheader={
                            <ListSubheader
                                component='div'
                                id='libraries-subheader'
                            >
                                {globalize.translate('HeaderLibraries')}
                            </ListSubheader>
                        }
                    >
                        {userViews.map((view) => (
                            <ListItem key={view.Id} disablePadding>
                                <ListItemLink
                                    to={appRouter
                                        .getRouteUrl(view, {
                                            context: view.CollectionType
                                        })
                                        .substring(1)}
                                >
                                    <ListItemIcon>
                                        <LibraryIcon item={view} />
                                    </ListItemIcon>
                                    <ListItemText primary={view.Name} />
                                </ListItemLink>
                            </ListItem>
                        ))}
                    </List>
                </>
            )}
        </>
    );
};

export default MainDrawerContent;
