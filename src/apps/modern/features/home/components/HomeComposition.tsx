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
import type {
    HomeSection as HomeSectionId,
    ShelfRecipe
} from 'themes/platform/contract';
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
import HomeHero from './HomeHero';
import HomeSection from './HomeSection';

import './HomeComposition.scss';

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
    recipe: ShelfRecipe;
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
            coming={{ aspect: cardOptions.imageAspect, density, ...recipe }}
            isError={query.isError}
            onRetry={() => void query.refetch()}
            isEmpty={!query.data?.length}
        >
            <MediaShelf
                id={`home-latest-${view.Id}`}
                title={title.text}
                titleLang={title.langAttribute}
                density={density}
                layout={recipe.layout}
            >
                {toMediaCardPropsArray(query.data, client, cardOptions).map(
                    (cardProps) => (
                        <MediaCard
                            key={cardProps.href}
                            {...cardProps}
                            shape={recipe.shape}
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
 * The home page. The theme orders and selects its sections, and nothing else: every read below is
 * made whatever the theme says, so that hiding a section never changes a request (RFC-0007 §4.7).
 */
const HomeComposition: FC = () => {
    const { client, user } = useApi();
    const isAdministrator = !!user?.Policy?.IsAdministrator;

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
    const {
        sections,
        featured,
        shelfDensity: density,
        shelves,
        backdrop
    } = usePresentation().page.home;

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

    const renderSection = (section: HomeSectionId): ReactNode => {
        switch (section) {
            case 'hero':
                return (
                    <HomeHero
                        key='hero'
                        isLoading={
                            resumeQuery.isPending ||
                            (!resumeQuery.data?.Items?.length &&
                                (nextUpQuery.isPending ||
                                    (!nextUpQuery.data?.Items?.length &&
                                        latest.some(
                                            (result) => result.isPending
                                        ))))
                        }
                        resumeItems={resumeQuery.data?.Items}
                        nextUpItems={nextUpQuery.data?.Items}
                        featuredMovie={featuredMovie}
                        apiClient={client}
                        ambient={backdrop === 'ambient'}
                        recipe={featured}
                    />
                );

            case 'libraries':
                return (
                    <HomeSection
                        key='libraries'
                        title={myMediaTitle.text}
                        titleLang={myMediaTitle.langAttribute}
                        isLoading={userViewsQuery.isPending}
                        coming={{
                            aspect: MY_MEDIA_OPTIONS.imageAspect,
                            density,
                            ...shelves.libraries
                        }}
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
                            layout={shelves.libraries.layout}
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
                                        shape={shelves.libraries.shape}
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
                        coming={{
                            aspect: CONTINUE_WATCHING_OPTIONS.imageAspect,
                            density,
                            ...shelves.continueWatching
                        }}
                        isError={resumeQuery.isError}
                        onRetry={() => void resumeQuery.refetch()}
                        isEmpty={!resumeQuery.data?.Items?.length}
                    >
                        <MediaShelf
                            id='home-continueWatching'
                            title={continueWatchingTitle.text}
                            titleLang={continueWatchingTitle.langAttribute}
                            density={density}
                            layout={shelves.continueWatching.layout}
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
                                        shape={shelves.continueWatching.shape}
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
                        coming={{
                            aspect: NEXT_UP_OPTIONS.imageAspect,
                            density,
                            ...shelves.nextUp
                        }}
                        isError={nextUpQuery.isError}
                        onRetry={() => void nextUpQuery.refetch()}
                        isEmpty={!nextUpQuery.data?.Items?.length}
                    >
                        <MediaShelf
                            id='home-nextUp'
                            title={nextUpTitle.text}
                            titleLang={nextUpTitle.langAttribute}
                            density={density}
                            layout={shelves.nextUp.layout}
                        >
                            {toMediaCardPropsArray(
                                nextUpQuery.data?.Items,
                                client,
                                NEXT_UP_OPTIONS
                            ).map((cardProps) => (
                                <MediaCard
                                    key={cardProps.href}
                                    {...cardProps}
                                    shape={shelves.nextUp.shape}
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

export default HomeComposition;
