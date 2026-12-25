import React, {
    createContext,
    type FC,
    type PropsWithChildren,
    useContext,
    useLayoutEffect,
    useState,
    useSyncExternalStore
} from 'react';

import './Ambient.scss';

interface AmbientStore {
    /** The artwork asked for by the page on screen. */
    read: () => string | undefined;
    show: (src: string | undefined) => void;
    subscribe: (listener: () => void) => () => void;
}

function createStore(): AmbientStore {
    let artwork: string | undefined;
    const listeners = new Set<() => void>();
    return {
        read: () => artwork,
        show: (src) => {
            artwork = src;
            for (const listener of listeners) listener();
        },
        subscribe: (listener) => {
            listeners.add(listener);
            return () => {
                listeners.delete(listener);
            };
        }
    };
}

/** The window of the application, unless a picture of it stands inside a page. */
const AmbientContext = createContext(createStore());

/** Keeps the atmosphere of what it holds apart from the window's. */
export const AmbientScope: FC<PropsWithChildren> = ({ children }) => {
    const [store] = useState(createStore);
    return (
        <AmbientContext.Provider value={store}>
            <AmbientLayer />
            {children}
        </AmbientContext.Provider>
    );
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
    const { show } = useContext(AmbientContext);
    useLayoutEffect(() => {
        show(src);
        return () => show(undefined);
    }, [show, src]);

    return null;
};

interface Picture {
    id: number;
    /** None: the window's own background, faded in over the last artwork. */
    src: string | undefined;
}

/** Part of the shell, behind every page. Decorative, so it has no accessible name. */
export const AmbientLayer: FC = () => {
    const { read, subscribe } = useContext(AmbientContext);
    const src = useSyncExternalStore(subscribe, read);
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
