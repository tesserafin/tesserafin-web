import AppBar, { type AppBarProps } from '@mui/material/AppBar';
import useScrollTrigger from '@mui/material/useScrollTrigger';
import React, {
    useLayoutEffect,
    useRef,
    useState,
    type FC,
    type PropsWithChildren
} from 'react';

import type { HeaderRecipe } from 'themes/platform/contract';

import './OffsetAppBar.scss';

/** The default height of an AppBar. */
const DEFAULT_APP_BAR_HEIGHT = 64;
/** The height of a dense AppBar. */
const DENSE_APP_BAR_HEIGHT = 48;

interface OffsetAppBarProps extends AppBarProps {
    /** Use the dense variant of the AppBar, which has a smaller default height. */
    dense?: boolean;
    /** The elevation to apply when the user has scrolled. Defaults to 1. */
    elevation?: number;
    /** Told the bar's measured height, for content that must sit under it (a sticky column). */
    onHeightChange?: (height: number) => void;
    /**
     * The theme's header recipe (THEME-B1), for the modern shell only. Absent — the dashboard —
     * the bar is exactly what it always was.
     */
    recipe?: HeaderRecipe;
    /**
     * THEME-B2 `overlap: hero`, already decided by the shell (recipe, wide window, a page that
     * declares a compatible lead image): no spacer, and the header's whole footprint published as
     * `--rf-header-footprint` on `<html>`, with `data-rf-under-header`, for that page to clear.
     */
    overlap?: boolean;
    /** Reset nested scroll state when the active route changes. */
    pageKey?: string;
}

/**
 * MUI colour, elevation and data attributes for a header in a given scroll state. The default
 * recipe keeps MUI's own path (transparent at rest; `default` with the given elevation once
 * scrolled), so a theme that says nothing renders byte for byte as before; every other value is
 * drawn by `OffsetAppBar.scss` from the attributes. Shared with the Theme Studio preview, which
 * draws the same bar unscrolled and scrolled side by side.
 */
export function headerBarProps(
    recipe: HeaderRecipe | undefined,
    scrolled: boolean,
    elevation: number
) {
    let material: string = scrolled ? 'surface' : 'transparent';
    if (recipe) material = recipe.material[scrolled ? 'scrolled' : 'rest'];
    return {
        color:
            material === 'surface'
                ? ('default' as const)
                : ('transparent' as const),
        elevation:
            scrolled && (recipe?.separator ?? 'shadow') === 'shadow'
                ? elevation
                : 0,
        'data-rf-header-material': recipe && material,
        'data-rf-header-separator': recipe?.separator,
        'data-rf-header-shape': recipe?.shape,
        'data-rf-header-density': recipe?.density
    };
}

/**
 * Only a fixed bar needs a spacer. In-flow bars reserve their own room.
 */
const OffsetAppBar: FC<PropsWithChildren<OffsetAppBarProps>> = ({
    children,
    dense = false,
    elevation = 1,
    onHeightChange,
    recipe,
    overlap = false,
    pageKey,
    ...props
}) => {
    const anchor = recipe?.anchor ?? 'fixed';
    const themed = Boolean(recipe);
    const inFlow = anchor !== 'fixed';
    const [pageScrolled, setPageScrolled] = useState(false);
    const appBarRef = useRef<HTMLElement>(null);
    const [height, setHeight] = useState(
        dense ? DENSE_APP_BAR_HEIGHT : DEFAULT_APP_BAR_HEIGHT
    );

    useLayoutEffect(() => {
        onHeightChange?.(height);
    }, [height, onHeightChange]);

    const scrollTrigger = useScrollTrigger({
        disableHysteresis: true,
        threshold: 0
    });

    useLayoutEffect(() => {
        const el = appBarRef.current;
        if (!el) return;

        // Flow positions move relative to the viewport. Measure their intrinsic height plus
        // the floating inset, never their bottom edge after a scroll.
        const updateHeight = () => {
            const rect = el.getBoundingClientRect();
            const inset = parseFloat(getComputedStyle(el).marginTop) || 0;
            setHeight(Math.ceil(inFlow ? rect.height + inset : rect.bottom));
        };
        updateHeight();
        const observer = new ResizeObserver(updateHeight);
        observer.observe(el);
        window.addEventListener('resize', updateHeight);
        return () => {
            observer.disconnect();
            window.removeEventListener('resize', updateHeight);
        };
    }, [inFlow, recipe?.shape]);

    useLayoutEffect(() => {
        setPageScrolled(false);
        if (!themed) return;
        // Scroll does not bubble. Capture page-level scrollers, ignoring shelves, drawers
        // and small panels that scroll independently of the current page.
        const shell = appBarRef.current?.parentElement;
        if (!shell) return;
        const onScroll = (event: Event) => {
            const target = event.target;
            if (!(target instanceof HTMLElement) || !target.closest('main'))
                return;
            if (
                target.tagName === 'MAIN' ||
                target.clientHeight >= window.innerHeight - height - 1
            ) {
                setPageScrolled(target.scrollTop > 0);
            }
        };
        shell.addEventListener('scroll', onScroll, true);
        return () => shell.removeEventListener('scroll', onScroll, true);
    }, [pageKey, height, themed]);

    // What is said at the top of the window is said under the bar.
    useLayoutEffect(() => {
        const root = document.documentElement;
        root.style.setProperty('--rf-header-bottom', `${height}px`);
        return () => {
            root.style.removeProperty('--rf-header-bottom');
        };
    }, [height]);

    /*
     * The footprint is the measured bottom edge of the outermost fixed element: the main row, any
     * row the toolbar wrapped onto, the library toolbar and a floating bar's inset — kept current by
     * the observer above. The page reads it; it never guesses the main row's height.
     */
    useLayoutEffect(() => {
        if (!overlap) return;
        const root = document.documentElement;
        root.style.setProperty('--rf-header-footprint', `${height}px`);
        root.setAttribute('data-rf-under-header', '');
        return () => {
            root.style.removeProperty('--rf-header-footprint');
            root.removeAttribute('data-rf-under-header');
        };
    }, [overlap, height]);

    return (
        <>
            <AppBar
                {...props}
                ref={appBarRef}
                position={anchor}
                data-rf-header-anchor={recipe?.anchor}
                style={{
                    // A layer of its own while pages change under it: see `pageTransition.scss`.
                    viewTransitionName: 'rf-header',
                    ...props.style,
                    ...(inFlow && overlap && { marginBottom: -height })
                }}
                {...headerBarProps(
                    recipe,
                    scrollTrigger || pageScrolled,
                    elevation
                )}
                data-rf-header-overlap={overlap ? 'hero' : undefined}
            >
                {children}
            </AppBar>
            {/* Spacer to prevent content rendering under the AppBar */}
            <div
                aria-hidden='true'
                style={{
                    height: overlap || inFlow ? 0 : height,
                    width: '100%',
                    flexShrink: 0
                }}
            />
        </>
    );
};

export default OffsetAppBar;
