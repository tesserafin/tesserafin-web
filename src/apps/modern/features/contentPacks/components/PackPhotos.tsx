import Dialog from '@mui/material/Dialog';
import React, {
    type FC,
    type ReactNode,
    useCallback,
    useEffect,
    useMemo,
    useRef
} from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import screenfull from 'screenfull';

import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';
import type { BaseItemDto } from 'lib/tesserafin-sdk';
import { EmptyState, ErrorState, LoadingState } from 'ui';
import Button from 'ui/components/Button/Button';
import { Icon } from 'ui/components/Icon/Icon';

import { PhotoWall } from '../../photos/components/PhotoWall';
import type { WallArrangement } from '../../photos/utils/arrangeTiles';
import { type LaterPhotos, openPhotos } from '../../photos/utils/openPhotos';
import { useContentPackWall } from '../api/useContentPackQueries';
import { WHOLE_SCREEN } from '../hooks/usePackView';

import './PackPhotos.scss';

interface PackPhotosProps {
    packId: string | undefined;
    name: string;
    arrangement: WallArrangement;
    /** The choice of the arrangement, which is also on the whole screen. */
    choice: ReactNode;
}

/** Said to the page on the whole screen: the way back out of it is the previous page. */
interface FromPack {
    isFromPack?: boolean;
}

const NO_PHOTOS: BaseItemDto[] = [];

/** What someone put in the pack by hand may be something else. */
const onlyPhotos = (items: BaseItemDto[]) =>
    items.filter(({ MediaType }) => MediaType === 'Photo');

/**
 * The photos of a pack on a wall, in the page or on the whole screen. One that is chosen is shown alone,
 * and from there the others are one step away.
 */
export const PackPhotos: FC<PackPhotosProps> = ({
    packId,
    name,
    arrangement,
    choice
}) => {
    const { client: apiClient, user } = useApi();
    const navigate = useNavigate();
    const location = useLocation();
    const [searchParams, setSearchParams] = useSearchParams();
    const isWhole = searchParams.has(WHOLE_SCREEN);
    const whole = useRef<HTMLDivElement>(null);

    const {
        data,
        isPending,
        isError,
        refetch,
        hasNextPage,
        isFetchingNextPage,
        isFetchNextPageError,
        fetchNextPage
    } = useContentPackWall(packId);
    const photos = useMemo(
        () => data?.pages.flatMap(({ items }) => items) ?? NO_PHOTOS,
        [data]
    );

    const onNearEnd = useCallback(() => {
        // After a failure the viewer asks again, not the wall by itself.
        if (hasNextPage && !isFetchingNextPage && !isFetchNextPageError) {
            void fetchNextPage();
        }
    }, [fetchNextPage, hasNextPage, isFetchNextPageError, isFetchingNextPage]);

    const show = useCallback(
        (first: BaseItemDto | undefined, isPlaying: boolean) => {
            const shown = onlyPhotos(photos);
            let given = shown.length;
            const getLater = async (): Promise<LaterPhotos> => {
                let later: BaseItemDto[];
                let isLast: boolean;
                let isError: boolean;
                do {
                    // The wall may be asking for the same page.
                    const result = await fetchNextPage({
                        cancelRefetch: false
                    });
                    later = onlyPhotos(
                        result.data?.pages.flatMap(({ items }) => items) ?? []
                    ).slice(given);
                    isLast = !result.hasNextPage;
                    isError = result.isFetchNextPageError;
                } while (later.length === 0 && !isLast && !isError);
                given += later.length;
                return { photos: later, isLast };
            };
            void openPhotos(
                shown,
                Math.max(0, first ? shown.indexOf(first) : 0),
                user,
                isPlaying,
                getLater
            );
        },
        [fetchNextPage, photos, user]
    );
    const onOpen = useCallback(
        (photo: BaseItemDto) => show(photo, false),
        [show]
    );
    const onPlay = useCallback(() => show(undefined, true), [show]);

    const openWhole = useCallback(() => {
        // Only a press may ask for it. A phone from Apple has no such thing: the window is enough.
        if (screenfull.isEnabled) void screenfull.request().catch(() => {});
        const next = new URLSearchParams(searchParams);
        next.set(WHOLE_SCREEN, '1');
        setSearchParams(next, {
            state: { isFromPack: true } satisfies FromPack
        });
    }, [searchParams, setSearchParams]);

    const closeWhole = useCallback(() => {
        if ((location.state as FromPack | null)?.isFromPack) {
            navigate(-1);
            return;
        }
        const next = new URLSearchParams(searchParams);
        next.delete(WHOLE_SCREEN);
        setSearchParams(next, { replace: true });
    }, [location.state, navigate, searchParams, setSearchParams]);

    // However it is left: with the button, the key of the browser, or the way back of a remote.
    useEffect(() => {
        if (!isWhole || !screenfull.isEnabled) return;
        return () => {
            if (screenfull.isFullscreen) void screenfull.exit();
        };
    }, [isWhole]);
    useEffect(() => {
        if (!isWhole || !screenfull.isEnabled) return;
        const onChange = () => {
            // A photo alone has the same key: it closes that photo, not the wall behind it.
            if (
                !screenfull.isFullscreen &&
                !document.querySelector('.slideshowDialog')
            ) {
                closeWhole();
            }
        };
        screenfull.on('change', onChange);
        return () => screenfull.off('change', onChange);
    }, [closeWhole, isWhole]);

    const focusFirst = useCallback(() => {
        whole.current
            ?.querySelector<HTMLElement>('.rf-photo-wall a')
            ?.focus({ preventScroll: true });
    }, []);

    if (isPending) {
        return (
            <LoadingState
                variant='grid'
                label={globalize.translate('Loading')}
            />
        );
    }

    if (isError && photos.length === 0) {
        return (
            <ErrorState
                title={globalize.translate('HeaderError')}
                message={globalize.translate('ErrorDefault')}
                retryLabel={globalize.translate('Retry')}
                onRetry={refetch}
            />
        );
    }

    if (photos.length === 0) {
        return (
            <EmptyState
                title={globalize.translate('MessageContentPackEmpty')}
            />
        );
    }

    const wallThat = (isShown: boolean) => (
        <PhotoWall
            photos={photos}
            total={data?.pages[0].totalRecordCount ?? photos.length}
            arrangement={arrangement}
            apiClient={apiClient}
            aria-label={name}
            onOpen={onOpen}
            onNearEnd={isShown ? onNearEnd : undefined}
        />
    );
    // A pack for photos may hold a video, which the slideshow passes over.
    const play = onlyPhotos(photos).length > 0 && (
        <Button
            variant='outlined'
            startIcon={<Icon name='play_arrow' />}
            onClick={onPlay}
        >
            {globalize.translate('ButtonSlideshow')}
        </Button>
    );

    return (
        <>
            <div className='rf-pack-photos__actions'>
                {play}
                <Button
                    variant='outlined'
                    startIcon={<Icon name='fullscreen' />}
                    onClick={openWhole}
                >
                    {globalize.translate('Fullscreen')}
                </Button>
            </div>
            {/* It stays behind the whole screen, where it was, and asks for nothing meanwhile. */}
            {wallThat(!isWhole)}
            {isFetchNextPageError && (
                <Button variant='outlined' onClick={() => fetchNextPage()}>
                    {globalize.translate('Retry')}
                </Button>
            )}

            <Dialog
                fullScreen
                open={isWhole}
                onClose={closeWhole}
                // The photo that is shown alone is a dialog of its own, above this one.
                disableEnforceFocus
                className='rf-pack-photos__whole'
                slotProps={{
                    // Not a dialog of the theme, which leaves room around it: the photos have all of it.
                    paper: { 'data-rf-slot': '', 'aria-label': name },
                    transition: { onEntered: focusFirst }
                }}
            >
                <div ref={whole} className='rf-pack-photos__screen'>
                    <div className='rf-pack-photos__bar'>
                        {choice}
                        <div className='rf-pack-photos__actions'>
                            {play}
                            <Button
                                variant='outlined'
                                startIcon={<Icon name='close' />}
                                onClick={closeWhole}
                            >
                                {globalize.translate('ButtonClose')}
                            </Button>
                        </div>
                    </div>
                    {wallThat(true)}
                </div>
            </Dialog>
        </>
    );
};
