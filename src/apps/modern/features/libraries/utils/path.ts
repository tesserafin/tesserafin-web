import * as userSettings from 'scripts/settings/userSettings';
import type { LibraryTab } from 'types/libraryTab';

import { LibraryRoutes } from '../constants/libraryRoutes';

/**
 * Utility function to check if a path is a details path.
 */
export const isDetailsPath = (path: string) => path === '/details';

/**
 * Utility function to check if a path is a library path.
 */
export const isLibraryPath = (path: string) =>
    LibraryRoutes.some((route) => route.path === path);

const viewKey = (libraryId: string) => `landing-${libraryId}`;

/** The library opens on this view from now on, on every device of the user. */
export const rememberView = (libraryId: string, view: LibraryTab) =>
    userSettings.set(viewKey(libraryId), view);

/** The view a library opens on: the last one chosen in it, or the first one of its kind. */
export const getDefaultViewIndex = (
    path: string,
    libraryId?: string | null
) => {
    if (!libraryId) return 0;

    const views =
        LibraryRoutes.find((route) => route.path === path)?.views ?? [];
    const defaultView = userSettings.get(viewKey(libraryId));

    return (
        views.find((view) => view.view === defaultView)?.index ??
        views.find((view) => view.isDefault)?.index ??
        0
    );
};
