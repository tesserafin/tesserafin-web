import { AsyncRoute } from 'components/router/AsyncRoute';
import { AppType } from 'constants/appType';

export const ASYNC_USER_ROUTES: AsyncRoute[] = [
    { path: 'details', type: AppType.Modern },
    // The player (DEBT-WEB-2): its route renders the legacy view and the React track menus.
    { path: 'video', type: AppType.Modern },
    { path: 'contentpacks', type: AppType.Modern },
    {
        path: 'contentpacks/:packId',
        page: 'contentpacks',
        type: AppType.Modern
    },
    { path: 'home', type: AppType.Modern },
    { path: 'favorites', type: AppType.Modern },
    { path: 'watchlist', type: AppType.Modern },
    { path: 'homevideos', type: AppType.Modern },
    { path: 'library/:libraryId', page: 'library', type: AppType.Modern },
    /*
     * The three non-default destinations (design §5: Browse is the default and renders at the short
     * URL above, so there is no `/browse` segment to declare). One entry, not three, because the
     * segment is a param the page resolves — `LibraryView` redirects an unknown segment back to the
     * short URL rather than falling through to the 404 route.
     */
    {
        path: 'library/:libraryId/:destination',
        page: 'library',
        type: AppType.Modern
    },
    { path: 'livetv', type: AppType.Modern },
    { path: 'movies', type: AppType.Modern },
    { path: 'music', type: AppType.Modern },
    { path: 'books', type: AppType.Modern },
    { path: 'musicvideos', type: AppType.Modern },
    { path: 'boxsets', type: AppType.Modern },
    { path: 'playlists', type: AppType.Modern },
    { path: 'mixed', type: AppType.Modern },
    {
        path: 'mypreferencesdisplay',
        page: 'user/display',
        type: AppType.Modern
    },
    {
        path: 'mypreferencesplayback',
        page: 'user/playback',
        type: AppType.Modern
    },
    { path: 'appearance', page: 'user/appearance', type: AppType.Modern },
    // Linked from the page above rather than from the navigation: it is a tool for authors.
    {
        path: 'themestudio',
        page: 'user/themeStudio',
        type: AppType.Modern
    },
    {
        path: 'mypreferencesmenu',
        page: 'user/settings',
        type: AppType.Modern
    },
    // Passkeys (RFC-0012 §5.2), linked from the user menu.
    {
        path: 'mypreferencespasskeys',
        page: 'user/passkeys',
        type: AppType.Modern
    },
    // Approve a Quick Connect code (web#374).
    { path: 'quickconnect', page: 'quickConnect', type: AppType.Modern },
    { path: 'search', type: AppType.Modern },
    { path: 'tv', page: 'shows', type: AppType.Modern },
    { path: 'userprofile', page: 'user/userprofile' }
];
