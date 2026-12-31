import React, {
    type CSSProperties,
    type FC,
    type MouseEvent,
    useCallback,
    useEffect,
    useLayoutEffect,
    useMemo,
    useRef,
    useState
} from 'react';

import type { BaseItemDto } from 'lib/tesserafin-sdk';

import {
    type ImageApiClient,
    toMediaCardProps
} from '../../home/utils/mediaCardProps';
import { photoUrl } from '../utils/photoUrl';
import { arrangeTiles, type WallArrangement } from '../utils/arrangeTiles';

import './PhotoWall.scss';

interface PhotoWallProps {
    photos: BaseItemDto[];
    /** How many there are, those that are not here yet included. */
    total: number;
    arrangement: WallArrangement;
    apiClient: ImageApiClient | undefined;
    'aria-label': string;
    /** A photo was chosen. What is not a photo opens its page. */
    onOpen: (photo: BaseItemDto) => void;
    /** The end of the wall is near: it is time for more photos. Another function is asked anew. */
    onNearEnd?: () => void;
}

/** What is in the page: the part of the wall on the screen, and as much before and after it. */
interface Shown {
    top: number;
    bottom: number;
}

/**
 * Photos side by side, in their order. Only those near the screen are in the page, so a wall may hold
 * the photos of a lifetime.
 */
export const PhotoWall: FC<PhotoWallProps> = ({
    photos,
    total,
    arrangement,
    apiClient,
    'aria-label': label,
    onOpen,
    onNearEnd
}) => {
    const root = useRef<HTMLUListElement>(null);
    const [width, setWidth] = useState(0);
    const [shown, setShown] = useState<Shown>({ top: 0, bottom: 0 });
    // It stays in the page wherever the wall is moved to, or the focus would be lost with it.
    const [focused, setFocused] = useState<string>();

    const wall = useMemo(
        () =>
            arrangeTiles(
                arrangement,
                photos.map((photo) => photo.PrimaryImageAspectRatio),
                width
            ),
        [arrangement, photos, width]
    );

    useLayoutEffect(() => {
        const element = root.current;
        if (!element) return;
        let frame = 0;
        const look = () => {
            frame = 0;
            const box = element.getBoundingClientRect();
            const screen = window.innerHeight;
            // In steps of half a screen, so that most of the scrolling draws nothing again.
            const step = Math.max(1, screen / 2);
            const top = Math.floor(-box.top / step) * step - screen;
            // Not that of the box, which is smaller while a dialog opens.
            setWidth(element.clientWidth);
            setShown((before) =>
                before.top === top && before.bottom === top + 3.5 * screen
                    ? before
                    : { top, bottom: top + 3.5 * screen }
            );
        };
        const lookSoon = () => {
            frame ||= requestAnimationFrame(look);
        };
        look();

        // Capture: the wall may be in something that scrolls on its own.
        window.addEventListener('scroll', lookSoon, {
            capture: true,
            passive: true
        });
        window.addEventListener('resize', lookSoon);
        // Old televisions do not have it: the event above is enough for them.
        const observer =
            typeof ResizeObserver === 'undefined'
                ? undefined
                : new ResizeObserver(lookSoon);
        observer?.observe(element);
        return () => {
            cancelAnimationFrame(frame);
            window.removeEventListener('scroll', lookSoon, true);
            window.removeEventListener('resize', lookSoon);
            observer?.disconnect();
        };
    }, []);

    const isNearEnd = width > 0 && shown.bottom >= wall.height;
    // biome-ignore lint/correctness/useExhaustiveDependencies: asks again when more came and the end is still near.
    useEffect(() => {
        if (isNearEnd) onNearEnd?.();
    }, [isNearEnd, onNearEnd, photos.length]);

    const onClick = useCallback(
        (event: MouseEvent<HTMLAnchorElement>) => {
            const photo = photos[Number(event.currentTarget.dataset.index)];
            // With a key held, a new tab is asked for.
            if (
                photo?.MediaType !== 'Photo' ||
                event.ctrlKey ||
                event.metaKey ||
                event.shiftKey
            ) {
                return;
            }
            event.preventDefault();
            onOpen(photo);
        },
        [onOpen, photos]
    );

    return (
        <ul
            ref={root}
            // biome-ignore lint/a11y/noRedundantRoles: without its marks, a list is none for VoiceOver.
            role='list'
            className='rf-photo-wall'
            aria-label={label}
            data-arrangement={arrangement}
            style={{ height: wall.height }}
        >
            {wall.tiles.map((tile, index) => {
                const photo = photos[index];
                const isShown =
                    photo.Id === focused ||
                    (tile.top < shown.bottom &&
                        tile.top + tile.height > shown.top);
                return isShown ? (
                    <li
                        key={photo.Id}
                        className='rf-photo-wall__tile'
                        style={tile satisfies CSSProperties}
                        aria-setsize={total}
                        aria-posinset={index + 1}
                    >
                        <a
                            href={
                                toMediaCardProps(photo, apiClient, {
                                    imageAspect: 'square'
                                }).href
                            }
                            data-index={index}
                            onClick={onClick}
                            onFocus={() => setFocused(photo.Id)}
                            onBlur={() => setFocused(undefined)}
                        >
                            <img
                                src={photoUrl(photo, apiClient, tile)}
                                alt={photo.Name ?? ''}
                                draggable={false}
                            />
                        </a>
                    </li>
                ) : null;
            })}
        </ul>
    );
};
