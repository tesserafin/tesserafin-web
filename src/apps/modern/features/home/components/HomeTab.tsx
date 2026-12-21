import React, {
    type ComponentProps,
    type FC,
    type ReactNode,
    useMemo
} from 'react';

import LibraryIcon from 'apps/modern/components/LibraryIcon';
import { useApi } from 'hooks/useApi';
import { useSlotText } from 'hooks/useSlotText';
import globalize from 'lib/globalize';
import type { BaseItemDto } from 'lib/tesserafin-sdk';
import type { HomeShelfRecipe } from 'themes/platform/contract';
import {
    MediaCard,
    MediaShelf,
    usePresentation,
    type MediaShelfDensity
} from 'ui';

import { useLatestMedia } from '../api/useLatestMedia';
import { useNextUp } from '../api/useNextUp';
import { usePersonalLibraryUpdate } from '../api/usePersonalLibrary';
import { useResumeItems } from '../api/useResumeItems';
import { useUserViews } from '../api/useUserViews';
import {
    getLatestMediaCardOptions,
    toMediaCardProps,
    toMediaCardPropsArray
} from '../utils/mediaCardProps';
import { getLatestMediaViews } from '../utils/latestMediaViews';
import {
    toRenderedHomeSections,
    type WebHomeSection
} from '../utils/homeRecipe';
import HomeHero from './HomeHero';
import HomeSection from './HomeSection';

import './HomeTab.scss';

type LibraryIconItem = ComponentProps<typeof LibraryIcon>['item'];

const MY_MEDIA_OPTIONS = { imageAspect: 'backdrop' as const };
const CONTINUE_WATCHING_OPTIONS = {
    imageAspect: 'backdrop' as const,
    preferThumb: true
};
const NEXT_UP_OPTIONS = { imageAspect: 'backdrop' as const, preferThumb: true };

interface LatestMediaSectionProps {
    view: BaseItemDto;
    density: MediaShelfDensity;
    recipe: HomeShelfRecipe | undefined;
    query: ReturnType<typeof useLatestMedia>[number];
}

const LatestMediaSection: FC<LatestMediaSectionProps> = ({
    view,
    density,
    recipe,
    query
}) => {
    const { client } = useApi();
    const aspect = usePresentation().mediaCard.imageAspect;
    const cardOptions = useMemo(() => {
        const options = getLatestMediaCardOptions(view.CollectionType);
        return aspect === 'backdrop' && view.CollectionType === 'movies'
            ? { ...options, imageAspect: aspect }
            : options;
    }, [aspect, view.CollectionType]);
    const title = useSlotText('home.latestMedia.title', 'LatestFromLibrary', {
        libraryName: view.Name ?? ''
    });

    return (
        <HomeSection
            title={title.text}
            titleLang={title.langAttribute}
            isLoading={query.isPending}
            isError={query.isError}
            onRetry={() => void query.refetch()}
            isEmpty={!query.data?.length}
        >
            <MediaShelf
                id={`home-latest-${view.Id}`}
                title={title.text}
                titleLang={title.langAttribute}
                density={density}
                layout={recipe?.layout}
            >
                {toMediaCardPropsArray(query.data, client, cardOptions).map(
                    (cardProps) => (
                        <MediaCard
                            key={cardProps.href}
                            {...cardProps}
                            shape={recipe?.shape}
                        />
                    )
                )}
            </MediaShelf>
        </HomeSection>
    );
};

/** The dashboard is another app behind the same hash router; a hash change is all it takes. */
const openLibrarySettings = () => {
    window.location.hash = '#/dashboard/libraries';
};

/**
 * The modern Home tab, composed from the active theme's resolved `presentation.page.home` recipe
 * (RFC-0007 §4.7).
 *
 * ## What the recipe does, and the two invariants that bound it
 *
 * It orders and selects sections. That is all. Two things are deliberately kept above it:
 *
 *  1. **Every query is unconditional.** `useUserViews`, `useResumeItems` and `useNextUp` are called
 *     before the recipe is consulted and regardless of what it says. `useLatestMedia` is one query
 *     per eligible library view, even when the recipe omits the latest shelves.
 *     The same responses supply the hero when the viewer has no viewing history.
 *     The set of requests Home issues is therefore identical under every
 *     recipe: a theme cannot change what the client asks the server for, cannot reach data the user
 *     is not entitled to, and cannot use "hide a section" as a covert way to stop a fetch
 *     (RFC-0007 §6.1). `HomeTab.recipe.test.tsx` asserts this with a recipe that omits a section,
 *     rather than trusting the reading.
 *  2. **Nothing here knows a theme id.** The recipe arrives already resolved through
 *     `usePresentation()`. There is no `if (themeId === …)` anywhere in this vertical, and adding a
 *     theme means adding a manifest, never editing this file.
 *
 * A section omitted by a recipe is HIDDEN, not unfetched and not reranked. Whether hiding a section
 * is the right product behaviour for a given section stays a product decision, recorded in
 * `docs/tesserafin/presentation-boundary.md` — composition must not quietly become a ranking
 * engine.
 *
 * `shelfDensity` is passed to every shelf, which is why it is bound here and not left to CSS: the
 * Theme Studio must not offer a control that only moves in its preview.
 */
const HomeTab: FC = () => {
    const { client, user } = useApi();
    const isAdministrator = !!user?.Policy?.IsAdministrator;

    /*
     * Unconditional, and above the recipe read on purpose — see invariant 1. Moving any of these
     * behind a section check is the single change that would turn composition into data access.
     */
    const userViewsQuery = useUserViews();
    const resumeQuery = useResumeItems();
    const updatePersonalLibrary = usePersonalLibraryUpdate();
    const nextUpQuery = useNextUp();

    const userViews = userViewsQuery.data?.Items;
    const latestMediaViews = useMemo(
        () => getLatestMediaViews(userViews),
        [userViews]
    );

    const latest = useLatestMedia(latestMediaViews);
    const homeRecipe = usePresentation().page.home;
    const sections = useMemo(
        () => toRenderedHomeSections(homeRecipe.sections),
        [homeRecipe.sections]
    );
    const density = homeRecipe.shelfDensity;
    const { shelves } = homeRecipe;

    // Preserve library order and avoid briefly promoting a film while resume data loads.
    const featuredMovie =
        sections.includes('hero') &&
        sections.includes('latestMedia') &&
        !resumeQuery.isPending &&
        !nextUpQuery.isPending &&
        !resumeQuery.data?.Items?.length &&
        !nextUpQuery.data?.Items?.length
            ? latest
                  .flatMap((result) => result.data ?? [])
                  .find(
                      (item) =>
                          item.Type === 'Movie' &&
                          item.Id &&
                          item.Name &&
                          (item.ImageTags?.Thumb ||
                              item.BackdropImageTags?.length ||
                              item.ImageTags?.Primary)
                  )
            : undefined;

    // THEME-A2 text slots: the theme's wording, or the application's, with its language.
    const myMediaTitle = useSlotText('home.libraries.title', 'HeaderMyMedia');
    const continueWatchingTitle = useSlotText(
        'home.continueWatching.title',
        'HeaderContinueWatching'
    );
    const nextUpTitle = useSlotText('home.nextUp.title', 'NextUp');

    const renderSection = (section: WebHomeSection): ReactNode => {
        switch (section) {
            case 'hero':
                return (
                    <HomeHero
                        key='hero'
                        resumeItems={resumeQuery.data?.Items}
                        nextUpItems={nextUpQuery.data?.Items}
                        featuredMovie={featuredMovie}
                        apiClient={client}
                        ambient={homeRecipe.backdrop === 'ambient'}
                    />
                );

            case 'libraries':
                return (
                    <HomeSection
                        key='libraries'
                        title={myMediaTitle.text}
                        titleLang={myMediaTitle.langAttribute}
                        isLoading={userViewsQuery.isPending}
                        isError={userViewsQuery.isError}
                        onRetry={() => void userViewsQuery.refetch()}
                        isEmpty={!userViews?.length}
                        emptyLabel={globalize.translate('MessageNothingHere')}
                        // A server with no library is where a first run that skipped the
                        // library step lands. Say what to do, as the legacy home page did.
                        emptyDescription={
                            isAdministrator
                                ? undefined
                                : globalize.translate('AskAdminToCreateLibrary')
                        }
                        emptyActionLabel={
                            isAdministrator
                                ? globalize.translate('ButtonAddMediaLibrary')
                                : undefined
                        }
                        onEmptyAction={openLibrarySettings}
                    >
                        <MediaShelf
                            id='home-libraries'
                            title={myMediaTitle.text}
                            titleLang={myMediaTitle.langAttribute}
                            density={density}
                            layout={shelves.libraries?.layout}
                        >
                            {(userViews ?? []).map((view) => {
                                const cardProps = toMediaCardProps(
                                    view,
                                    client,
                                    MY_MEDIA_OPTIONS
                                );
                                // A library with no artwork drew an empty tile: show what it
                                // holds, the same icon the navigation uses (WEB-UX-1).
                                return (
                                    <MediaCard
                                        key={cardProps.href}
                                        {...cardProps}
                                        shape={shelves.libraries?.shape}
                                        placeholderIcon={
                                            <LibraryIcon
                                                item={view as LibraryIconItem}
                                            />
                                        }
                                    />
                                );
                            })}
                        </MediaShelf>
                    </HomeSection>
                );

            case 'continueWatching':
                return (
                    <HomeSection
                        key='continueWatching'
                        title={continueWatchingTitle.text}
                        titleLang={continueWatchingTitle.langAttribute}
                        isLoading={resumeQuery.isPending}
                        isError={resumeQuery.isError}
                        onRetry={() => void resumeQuery.refetch()}
                        isEmpty={!resumeQuery.data?.Items?.length}
                    >
                        <MediaShelf
                            id='home-continueWatching'
                            title={continueWatchingTitle.text}
                            titleLang={continueWatchingTitle.langAttribute}
                            density={density}
                            layout={shelves.continueWatching?.layout}
                        >
                            {(resumeQuery.data?.Items ?? []).map((item) => {
                                const card = toMediaCardProps(
                                    item,
                                    client,
                                    CONTINUE_WATCHING_OPTIONS
                                );
                                const { Id: itemId } = item;
                                if (!card || !itemId) return null;
                                return (
                                    <MediaCard
                                        key={itemId}
                                        {...card}
                                        shape={shelves.continueWatching?.shape}
                                        actions={[
                                            ...(card.actions ?? []),
                                            {
                                                id: 'dismiss-resume',
                                                label: globalize.translate(
                                                    'DismissContinueWatching'
                                                ),
                                                icon: (
                                                    <span
                                                        className='material-icons'
                                                        aria-hidden
                                                    >
                                                        close
                                                    </span>
                                                ),
                                                onClick: () => {
                                                    if (
                                                        !updatePersonalLibrary.isPending
                                                    )
                                                        updatePersonalLibrary.mutate(
                                                            {
                                                                itemId,
                                                                patch: {
                                                                    IsResumeDismissed: true
                                                                }
                                                            }
                                                        );
                                                }
                                            }
                                        ]}
                                    />
                                );
                            })}
                        </MediaShelf>
                    </HomeSection>
                );

            case 'nextUp':
                return (
                    <HomeSection
                        key='nextUp'
                        title={nextUpTitle.text}
                        titleLang={nextUpTitle.langAttribute}
                        isLoading={nextUpQuery.isPending}
                        isError={nextUpQuery.isError}
                        onRetry={() => void nextUpQuery.refetch()}
                        isEmpty={!nextUpQuery.data?.Items?.length}
                    >
                        <MediaShelf
                            id='home-nextUp'
                            title={nextUpTitle.text}
                            titleLang={nextUpTitle.langAttribute}
                            density={density}
                            layout={shelves.nextUp?.layout}
                        >
                            {toMediaCardPropsArray(
                                nextUpQuery.data?.Items,
                                client,
                                NEXT_UP_OPTIONS
                            ).map((cardProps) => (
                                <MediaCard
                                    key={cardProps.href}
                                    {...cardProps}
                                    shape={shelves.nextUp?.shape}
                                />
                            ))}
                        </MediaShelf>
                    </HomeSection>
                );

            case 'latestMedia':
                // The one 1:N token: one shelf per eligible view. A recipe orders the group, never
                // an individual library — which libraries exist is authorization state.
                return (
                    <React.Fragment key='latestMedia'>
                        {latestMediaViews.map((view, index) => (
                            <LatestMediaSection
                                key={view.Id}
                                view={view}
                                query={latest[index]}
                                recipe={shelves.latestMedia}
                                density={density}
                            />
                        ))}
                    </React.Fragment>
                );
        }
    };

    return (
        <div className='rf-home-composition' data-rf-slot='home-composition'>
            {sections.map(renderSection)}
        </div>
    );
};

export default HomeTab;
