import React, {
    useEffect,
    useInsertionEffect,
    useLayoutEffect,
    useReducer,
    ViewTransition
} from 'react';
import { Outlet, useLocation } from 'react-router-dom';

import { placeArtwork } from './artworkMotion';
import { latestMotion, pageKey } from './navigationMotion';

import { watchLinks } from './prefetchItem';

import './pageTransition.scss';

/**
 * The page shown inside the shell. Opening another one animates the two pages and nothing else: the
 * header, the navigation and the player stay where they are.
 *
 * Only the page that leaves becomes a picture. The one that arrives is live from its first frame, so
 * a hurried viewer's next click or swipe is never lost; its animation is a plain CSS one, on `Page`.
 * Both are in `pageTransition.scss`, keyed on `data-rf-navigation`: which way the change goes.
 */
const PageTransition = () => {
    const key = pageKey(useLocation());
    // React holds the effects of a new page back until the animation ends, and with them its
    // requests and its focus. Any update releases them, so this one is sent as the animation starts.
    const [, releaseEffects] = useReducer((count: number) => count + 1, 0);

    // With the page change itself: earlier, it would redirect an animation still under way.
    // biome-ignore lint/correctness/useExhaustiveDependencies: one page change, one direction
    useInsertionEffect(() => {
        const motion = latestMotion();
        if (motion) {
            document.documentElement.setAttribute('data-rf-navigation', motion);
        }
    }, [key]);

    // Before the browser looks at the page that arrives.
    // biome-ignore lint/correctness/useExhaustiveDependencies: one page change, one artwork
    useLayoutEffect(placeArtwork, [key]);
    useEffect(watchLinks, []);

    return (
        <ViewTransition
            key={key}
            default='none'
            exit='rf-page'
            onExit={() => releaseEffects()}
        >
            <Outlet />
        </ViewTransition>
    );
};

export default PageTransition;
