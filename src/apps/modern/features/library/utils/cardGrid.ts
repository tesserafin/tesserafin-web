import type { LibraryRecipe } from 'themes/platform/contract';
import type { LoadingStateProps } from 'ui';

import type { LibraryViewMode } from '../constants/librarySections';
import type { LibraryDensity } from './density';

/**
 * How narrow a card may be in the grid of a library. One item per row is the point of a list, so it is
 * as wide as the page. At the minimum of a poster, a wide card is a thumbnail of 160x90; 16rem keeps
 * it a picture, about five across 1440px and one on a phone.
 */
export const gridItemWidth = (
    cardAspect: LibraryRecipe['cardAspect'],
    viewMode?: LibraryViewMode
) =>
    (viewMode === 'list' && '100%') ||
    (cardAspect === 'backdrop' && '16rem') ||
    undefined;

/** The places of the cards while they are on their way. */
export const comingCards = ({
    layout,
    cardAspect,
    density,
    viewMode
}: Pick<LibraryRecipe, 'layout' | 'cardAspect'> & {
    density: LibraryDensity;
    viewMode?: LibraryViewMode;
}): Omit<LoadingStateProps, 'layout'> => ({
    variant: layout,
    aspect: cardAspect,
    density,
    context: 'library',
    minItemWidth: gridItemWidth(cardAspect, viewMode)
});
