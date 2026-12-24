import React, {
    type FC,
    useLayoutEffect,
    useState,
    useSyncExternalStore
} from 'react';

import './Ambient.scss';

/** The artwork asked for by the page on screen. */
let artwork: string | undefined;
const listeners = new Set<() => void>();

const show = (src: string | undefined) => {
    artwork = src;
    for (const listener of listeners) listener();
};

const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
};

export interface AmbientProps {
    /** An image the page ALREADY shows. The layer must never be the reason a request is made. */
    src: string;
}

/**
 * The atmosphere a recipe's `backdrop: 'ambient'` asks for (RFC-0007 §4.7): the given artwork,
 * blurred and dimmed, behind the whole window. The page only names it. `AmbientLayer` draws it, so
 * that it outlives the page and fades into the artwork of the next one.
 */
export const Ambient: FC<AmbientProps> = ({ src }) => {
    useLayoutEffect(() => {
        show(src);
        return () => show(undefined);
    }, [src]);

    return null;
};

interface Picture {
    id: number;
    /** None: the window's own background, faded in over the last artwork. */
    src: string | undefined;
}

/** Part of the shell, behind every page. Decorative, so it has no accessible name. */
export const AmbientLayer: FC = () => {
    const src = useSyncExternalStore(subscribe, () => artwork);
    // The picture on top, and those it is fading in over: the last artwork, and maybe a `none`.
    const [pictures, setPictures] = useState<readonly Picture[]>([]);
    const top = pictures.at(-1);

    if (top?.src !== src) {
        setPictures([...pictures.slice(-2), { id: (top?.id ?? 0) + 1, src }]);
    }

    const settle = (id: number) =>
        setPictures((current) =>
            current.filter((picture) => picture.id >= id && picture.src)
        );

    if (pictures.length === 0) return null;

    return (
        <div className='rf-ambient-layer' aria-hidden>
            {pictures.map((picture) =>
                picture.src ? (
                    <img
                        key={picture.id}
                        className='rf-ambient'
                        src={picture.src}
                        alt=''
                        onAnimationEnd={() => settle(picture.id)}
                    />
                ) : (
                    <div
                        key={picture.id}
                        className='rf-ambient rf-ambient--none'
                        onAnimationEnd={() => settle(picture.id)}
                    />
                )
            )}
        </div>
    );
};

export default Ambient;
