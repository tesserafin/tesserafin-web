import React, { useCallback, useMemo, type FC } from 'react';
import { useQueryClient } from '@tanstack/react-query';

import { appHost } from 'components/apphost';
import layoutManager from 'components/layoutManager';
import PrimaryMediaInfo from 'components/mediainfo/PrimaryMediaInfo';
import SecondaryMediaInfo from 'components/mediainfo/SecondaryMediaInfo';
import usePrimaryMediaInfo from 'components/mediainfo/usePrimaryMediaInfo';
import useSecondaryMediaInfo from 'components/mediainfo/useSecondaryMediaInfo';
import { useDeclareHeaderLead } from 'components/toolbar/headerLead';
import { AppFeature } from 'constants/appFeature';
import { useSlotText } from 'hooks/useSlotText';
import globalize from 'lib/globalize';
import { detailsBanner } from 'scripts/settings/userSettings';
import type { ItemDetailsSection } from 'themes/platform/contract';
import { usePresentation } from 'ui/presentation/PresentationContext';

import type { DetailItem, DetailUser } from '../adapters/itemDetailsApi';
import {
    childrenKind,
    useAdditionalParts,
    useChannelGuide,
    useDetailChildren,
    useItemCollections,
    useSaga,
    useLyrics,
    useMoreFromArtist,
    useMoreFromSeason,
    useMusicVideos,
    useNextUp,
    useSeriesSchedule,
    useSeriesTimerSchedule,
    useSimilarItems,
    useSpecialFeatures
} from '../api/useItemDetails';
import { useItemActions } from '../hooks/useItemActions';
import { useTrackSelection } from '../hooks/useTrackSelection';
import { useUserDataRefresh } from '../hooks/useUserDataRefresh';
import {
    LIST_VIEW_TYPES,
    ROW_TYPES,
    canManageLiveTv,
    childrenHeadingIsHidden,
    childrenHeadingKey,
    hasBackdrop,
    peopleHeadingKey,
    playbackGates,
    renderableChapters,
    splitCast
} from '../utils/itemPredicates';
import {
    birthdayText,
    deathDateText,
    seriesAirTimeText
} from '../utils/itemDates';
import { placeFamilies, resolveHeroLayout } from '../utils/itemDetailsRecipe';
import type { DetailsRouteParams } from '../utils/routeParams';
import CollectionGroups from './CollectionGroups';
import DetailActionBar from './DetailActionBar';
import DetailImage from './DetailImage';
import DetailSection, { SectionPlace } from './DetailSection';
import ItemCollectionGrid from './ItemCollectionGrid';
import ItemRows from './ItemRows';
import ItemName from './ItemName';
import ItemsSection from './ItemsSection';
import MetadataLists from './MetadataLists';
import Overview from './Overview';
import PeopleGrid from './PeopleGrid';
import ProgramGuide from './ProgramGuide';
import RecordingFields from './RecordingFields';
import SceneGrid from './SceneGrid';
import SagaSection from './SagaSection';
import ScheduleList from './ScheduleList';
import TrackSelections from './TrackSelections';

import './ItemDetailsView.scss';

interface ItemDetailsViewProps {
    item: DetailItem;
    user: DetailUser;
    params: DetailsRouteParams;
}

const list = (result: { Items?: DetailItem[] } | undefined) =>
    result?.Items ?? [];

/**
 * The sections of the Item Details page, in the order the theme's recipe gives them.
 *
 * The recipe decides which families of sections are shown and in which order, and nothing else:
 *  - every read is made whatever the recipe says, so hiding a family changes no request;
 *  - the header (name, facts, actions, track selectors, recording controls) is not in the recipe;
 *  - a section without data stays absent, whatever the recipe says.
 */
const ItemDetailsView: FC<ItemDetailsViewProps> = ({ item, user, params }) => {
    const queryClient = useQueryClient();
    const refresh = useCallback(() => {
        void queryClient.invalidateQueries({ queryKey: ['itemDetails'] });
    }, [queryClient]);

    useUserDataRefresh(item, params.serverId, refresh);

    const tracks = useTrackSelection(item, (key) => globalize.translate(key));
    const scheduleTitle = useSlotText(
        'details.schedule.title',
        'HeaderUpcomingOnTV'
    );
    const actions = useItemActions({
        item,
        user,
        tracks,
        serverId: params.serverId,
        refresh
    });

    const children = useDetailChildren(item, user);
    const moreFromSeason = useMoreFromSeason(item);
    const nextUp = useNextUp(item, user);
    const seriesSchedule = useSeriesSchedule(item);
    const similar = useSimilarItems(item);
    const { data: saga, isLoading: isSagaLoading } = useSaga(item);
    const collections = useItemCollections(item, user);
    const specials = useSpecialFeatures(item, user);
    const additionalParts = useAdditionalParts(item, user);
    const musicVideos = useMusicVideos(item, user);
    const moreFromArtist = useMoreFromArtist(item);
    const lyrics = useLyrics(item);
    const channelGuide = useChannelGuide(item);
    const seriesTimerSchedule = useSeriesTimerSchedule(
        item,
        canManageLiveTv(user)
    );

    // Everything the line can say but the episode title, which the name block already shows.
    const primaryInfoOptions = {
        showYearInfo: true,
        showAudioContainerInfo: true,
        showEpisodeTitleInfo: false,
        showOriginalAirDateInfo: true,
        showFolderRuntimeInfo: true,
        showRuntimeInfo: true,
        showItemCountInfo: true,
        showSeriesTimerInfo: true,
        showStartDateInfo: true,
        showProgramIndicatorInfo: true,
        showOfficialRatingInfo: true,
        showVideo3DFormatInfo: true,
        showPhotoSizeInfo: true
    };
    const primaryInfo = usePrimaryMediaInfo({
        item: item as never,
        ...primaryInfoOptions
    });
    // The time and the channel of a programme or a recording.
    const secondaryInfoOptions = {
        showProgramTimeInfo: true,
        showStartDateInfo: true,
        showChannelNumberInfo: true,
        showChannelInfo: true,
        channelInteractive: true
    };
    const secondaryInfo = useSecondaryMediaInfo({
        item: item as never,
        ...secondaryInfoOptions
    });

    const { cast, guestCast } = useMemo(() => splitCast(item), [item]);
    const chapters = useMemo(() => renderableChapters(item), [item]);

    const childKind = childrenKind(item);
    const childItems = list(children.data);
    const childrenHeading = globalize.translate(childrenHeadingKey(item));
    // Items by name and playlists list their children like the types of `LIST_VIEW_TYPES`.
    const isListChildren =
        childKind === 'itemsByName' ||
        childKind === 'playlist' ||
        LIST_VIEW_TYPES.includes(item.Type ?? '');
    const isBoxSet = item.Type === 'BoxSet';
    const siblings = list(moreFromSeason.data);
    const albumArtists = (item.AlbumArtists ?? []) as { Name?: string }[];
    const lyricLines = lyrics.data?.Lyrics ?? [];

    const gates = playbackGates(item);
    const actionBarShown = item.Type !== 'Program' || gates.canPlay;

    /** A collection that holds nothing playable offers neither play nor shuffle. */
    const suppressPlayback =
        isBoxSet &&
        childItems.length > 0 &&
        !childItems.some(
            (child) =>
                child.MediaType === 'Video' || child.MediaType === 'Audio'
        );

    const externalLinks = [
        ...(item.HomePageUrl
            ? [
                  {
                      Name: globalize.translate('ButtonWebsite'),
                      Url: item.HomePageUrl as string
                  }
              ]
            : []),
        ...((item.ExternalUrls ?? []) as { Name?: string; Url?: string }[])
    ];
    const externalLinksShown =
        !layoutManager.tv &&
        appHost.supports(AppFeature.ExternalLinks) &&
        externalLinks.length > 0;

    const tagline = (item.Taglines as string[] | undefined)?.[0];
    const tags = ((item.Type === 'Program' ? [] : item.Tags) ?? []) as string[];

    const isPerson = item.Type === 'Person';
    const birthPlace = (item.ProductionLocations as string[] | undefined)?.[0];
    const isSeriesTimer = item.Type === 'SeriesTimer';
    const airTime = seriesAirTimeText(item);

    // Resolved above the application: reading it here brings no manifest and no schema along.
    const recipe = usePresentation().page.itemDetails;
    const places = useMemo(
        () => placeFamilies(recipe.sections),
        [recipe.sections]
    );
    const hero = resolveHeroLayout({
        treatment: recipe.hero,
        itemSupportsBackdrop: hasBackdrop(item),
        // The viewer's own setting outranks the theme.
        userWantsBackdrop: detailsBanner(),
        itemHasBackdropImage:
            ((item.BackdropImageTags ?? []) as string[]).length > 0
    });
    const artwork = { ...hero, logo: hero.logo && recipe.name === 'logo' };
    // The immersive band is a lead image, which the header may overlap.
    useDeclareHeaderLead(hero.treatment === 'immersive');

    /** The sections of each family. The recipe orders the families and never opens a gate. */
    const families: Record<ItemDetailsSection, React.ReactNode> = {
        overview: (
            <>
                {tagline ? (
                    <DetailSection name='tagline'>
                        <p>
                            <bdi>{tagline}</bdi>
                        </p>
                    </DetailSection>
                ) : null}

                {item.Overview ? (
                    <DetailSection name='overview'>
                        <Overview markdown={item.Overview as string} />
                    </DetailSection>
                ) : null}
            </>
        ),

        mediaInfo: (
            <>
                {isPerson && item.PremiereDate ? (
                    <DetailSection name='itemBirthday'>
                        <p>{birthdayText(item)}</p>
                    </DetailSection>
                ) : null}

                {isPerson && birthPlace ? (
                    <DetailSection name='itemBirthLocation'>
                        <p>
                            {globalize.translate('BirthPlaceValue', birthPlace)}
                        </p>
                    </DetailSection>
                ) : null}

                {isPerson && item.EndDate ? (
                    <DetailSection name='itemDeathDate'>
                        <p>{deathDateText(item)}</p>
                    </DetailSection>
                ) : null}

                {airTime ? (
                    <DetailSection name='seriesAirTime'>
                        <p>{airTime}</p>
                    </DetailSection>
                ) : null}

                {tags.length ? (
                    <DetailSection name='itemTags'>
                        <p>
                            {globalize.translate('TagsValue', tags.join(', '))}
                        </p>
                    </DetailSection>
                ) : null}

                {externalLinksShown ? (
                    <DetailSection name='itemExternalLinks'>
                        <ul>
                            {externalLinks.map((link) => (
                                <li key={link.Url}>
                                    <a
                                        href={link.Url}
                                        target='_blank'
                                        rel='noreferrer'
                                    >
                                        {link.Name}
                                    </a>
                                </li>
                            ))}
                        </ul>
                    </DetailSection>
                ) : null}

                <DetailSection name='itemDetailsGroup'>
                    <MetadataLists item={item} layout={recipe.facts} />
                </DetailSection>
            </>
        ),

        nextUp: (
            <ItemsSection
                name='nextUpSection'
                heading={globalize.translate('NextUp')}
                items={list(nextUp.data)}
                aspect='backdrop'
            />
        ),

        episodes: (
            <>
                <SagaSection itemId={item.Id} saga={saga} />

                {isBoxSet ? (
                    <DetailSection name='collectionItems'>
                        <CollectionGroups items={childItems} />
                    </DetailSection>
                ) : null}

                {/* Shown even when it is empty: for these types, "nothing here" is the answer. */}
                {childKind !== 'none' && !isBoxSet ? (
                    <DetailSection
                        name={
                            isListChildren
                                ? 'listChildrenCollapsible'
                                : 'childrenCollapsible'
                        }
                        heading={childrenHeading}
                        headingHidden={childrenHeadingIsHidden(item)}
                    >
                        {ROW_TYPES.includes(item.Type ?? '') ? (
                            <ItemRows
                                parent={item}
                                items={childItems}
                                user={user}
                                label={childrenHeading}
                            />
                        ) : (
                            <ItemCollectionGrid
                                items={childItems}
                                label={childrenHeading}
                            />
                        )}
                    </DetailSection>
                ) : null}

                <ItemsSection
                    name='additionalPartsCollapsible'
                    heading={globalize.translate('HeaderAdditionalParts')}
                    items={list(additionalParts.data)}
                    aspect='backdrop'
                />
            </>
        ),

        lyrics: lyricLines.length ? (
            <DetailSection
                name='lyricsSection'
                heading={globalize.translate('Lyrics')}
            >
                <p>
                    {lyricLines.map((line, index) => (
                        <React.Fragment key={index}>
                            {line.Text}
                            <br />
                        </React.Fragment>
                    ))}
                </p>
            </DetailSection>
        ) : null,

        moreFrom: (
            <>
                <ItemsSection
                    name='moreFromSeasonSection'
                    heading={globalize.translate(
                        'MoreFromValue',
                        (item.SeasonName as string) ?? ''
                    )}
                    // The episode of the page is one of them.
                    items={siblings.length > 1 ? siblings : []}
                    aspect='backdrop'
                />
                <ItemsSection
                    name='moreFromArtistSection'
                    heading={
                        item.Type === 'MusicArtist'
                            ? globalize.translate('HeaderAppearsOn')
                            : globalize.translate(
                                  'MoreFromValue',
                                  albumArtists[0]?.Name ?? ''
                              )
                    }
                    items={list(moreFromArtist.data)}
                    aspect='square'
                />
            </>
        ),

        cast: (
            <>
                {cast.length ? (
                    <DetailSection
                        name='castCollapsible'
                        heading={globalize.translate(peopleHeadingKey(item))}
                    >
                        <PeopleGrid
                            people={cast}
                            serverId={item.ServerId}
                            layout={recipe.people}
                        />
                    </DetailSection>
                ) : null}

                {guestCast.length ? (
                    <DetailSection
                        name='guestCastCollapsible'
                        heading={globalize.translate('HeaderGuestCast')}
                    >
                        <PeopleGrid
                            people={guestCast}
                            serverId={item.ServerId}
                            layout={recipe.people}
                        />
                    </DetailSection>
                ) : null}
            </>
        ),

        schedule: (
            <>
                {isSeriesTimer && canManageLiveTv(user) ? (
                    <DetailSection
                        name='seriesTimerScheduleSection'
                        heading={globalize.translate('Schedule')}
                    >
                        <ScheduleList items={list(seriesTimerSchedule.data)} />
                    </DetailSection>
                ) : null}

                {item.Type === 'TvChannel' ? (
                    <DetailSection name='programGuideSection'>
                        <ProgramGuide items={list(channelGuide.data)} />
                    </DetailSection>
                ) : null}

                {list(seriesSchedule.data).length ? (
                    <DetailSection
                        name='seriesScheduleSection'
                        heading={scheduleTitle.text}
                        headingLang={scheduleTitle.langAttribute}
                    >
                        <ScheduleList items={list(seriesSchedule.data)} />
                    </DetailSection>
                ) : null}
            </>
        ),

        extras: (
            <>
                <ItemsSection
                    name='specialsCollapsible'
                    heading={globalize.translate('SpecialFeatures')}
                    items={specials.data ?? []}
                    aspect='backdrop'
                />
                <ItemsSection
                    name='musicVideosCollapsible'
                    heading={globalize.translate('MusicVideos')}
                    items={list(musicVideos.data)}
                    aspect='backdrop'
                />
            </>
        ),

        chapters: chapters.length ? (
            <DetailSection
                name='scenesCollapsible'
                heading={globalize.translate('HeaderScenes')}
            >
                <SceneGrid item={item} chapters={chapters} />
            </DetailSection>
        ) : null,

        related: (
            <>
                <ItemsSection
                    name='collectionsCollapsible'
                    heading={globalize.translate('Collections')}
                    // The saga is already there, film by film.
                    items={
                        isSagaLoading
                            ? []
                            : (collections.data ?? []).filter(
                                  (collection) => collection.Name !== saga?.Name
                              )
                    }
                />
                <ItemsSection
                    name='similarCollapsible'
                    heading={globalize.translate('HeaderMoreLikeThis')}
                    items={list(similar.data)}
                />
            </>
        )
    };

    return (
        <div
            className='rf-item-details'
            data-rf-slot='item-details'
            data-rf-hero={hero.treatment}
            data-rf-controls={recipe.controls}
        >
            <DetailImage
                item={item}
                hero={artwork}
                ambient={recipe.backdrop === 'ambient'}
            />

            {/* The header: these parts are not in the recipe, and stay above it in this order. */}
            <DetailSection name='nameContainer'>
                <ItemName item={item} />
            </DetailSection>

            {primaryInfo.length > 0 && !isSeriesTimer ? (
                <DetailSection name='itemMiscInfo-primary'>
                    <PrimaryMediaInfo
                        item={item as never}
                        {...primaryInfoOptions}
                    />
                </DetailSection>
            ) : null}

            {secondaryInfo.length > 0 && !isSeriesTimer ? (
                <DetailSection name='itemMiscInfo-secondary'>
                    <SecondaryMediaInfo
                        item={item as never}
                        {...secondaryInfoOptions}
                    />
                </DetailSection>
            ) : null}

            {actionBarShown ? (
                <DetailSection name='mainDetailButtons'>
                    <DetailActionBar
                        item={item}
                        user={user}
                        actions={actions}
                        suppressPlayback={suppressPlayback}
                        nextEpisode={list(nextUp.data)[0]}
                    />
                </DetailSection>
            ) : null}

            {tracks.isOffered ? (
                <DetailSection name='trackSelections'>
                    <TrackSelections tracks={tracks} />
                </DetailSection>
            ) : null}

            {item.Type === 'Program' && canManageLiveTv(user) ? (
                <DetailSection name='recordingFields'>
                    <RecordingFields item={item} />
                </DetailSection>
            ) : null}

            {/* The families of the recipe, in its order. */}
            {places.map((place) => (
                <SectionPlace.Provider key={place.family} value={place}>
                    {families[place.family]}
                </SectionPlace.Provider>
            ))}
        </div>
    );
};

export default ItemDetailsView;
