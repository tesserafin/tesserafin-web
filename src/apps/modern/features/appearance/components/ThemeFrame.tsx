import createCache, { type EmotionCache } from '@emotion/cache';
import { CacheProvider } from '@emotion/react';
import React, {
    type FC,
    type ReactNode,
    useEffect,
    useLayoutEffect,
    useRef,
    useState
} from 'react';
import { createPortal } from 'react-dom';

import type { ShownTheme } from 'themes/platform/contract';
import { drawTheme } from 'themes/shownTheme';
import { PresentationProvider } from 'ui';
import { AmbientScope } from 'ui/components/Ambient/Ambient';

import './ThemeFrame.scss';

/** What the document says of the person and the device, which a theme has no part in. */
const SHARED = [
    'lang',
    'dir',
    'class',
    'data-rf-reduced-motion',
    'data-rf-text-size'
];

/** Material's rules stay under ours, as `MaterialProvider` puts them on the page. */
function materialCache(container: HTMLElement): EmotionCache {
    const cache = createCache({ key: 'frame', container, speedy: false });
    const { insert } = cache;
    cache.insert = (selector, serialized, sheet, keep) =>
        insert(
            selector,
            { ...serialized, styles: `@layer mui{${serialized.styles}}` },
            sheet,
            keep
        );
    return cache;
}

/** The stylesheets of the application, all loaded. The one of the theme on the page is left out. */
async function copyStyles(page: Document) {
    const copies = [...document.styleSheets].flatMap(
        ({ ownerNode, cssRules }) => {
            if (
                !(ownerNode instanceof HTMLElement) ||
                ownerNode.id === 'rf-theme'
            )
                return [];
            if (ownerNode instanceof HTMLLinkElement)
                return [page.importNode(ownerNode)];
            const style = page.createElement('style');
            // Material writes its rules without any text.
            style.textContent = [...cssRules]
                .map((rule) => rule.cssText)
                .join('');
            return [style];
        }
    );
    const own = page.createElement('style');
    own.id = 'rf-theme';
    const loaded = copies.map(
        (copy) =>
            copy instanceof HTMLLinkElement &&
            new Promise((resolve) => {
                copy.onload = resolve;
                copy.onerror = resolve;
            })
    );
    page.head.append(own, ...copies);
    await Promise.all(loaded);
}

interface ThemeFrameProps {
    theme: ShownTheme;
    /** The size of the screen it stands for, in pixels. */
    width: number;
    height: number;
    children: ReactNode;
}

/**
 * A piece of the application as a theme draws it, whatever theme is on the page: a document of its
 * own, so that the rules of one do not reach the other and that its width is a screen's. It is a
 * picture: nothing in it takes the focus or a gesture, and a screen reader does not find it.
 */
export const ThemeFrame: FC<ThemeFrameProps> = ({
    theme,
    width,
    height,
    children
}) => {
    const box = useRef<HTMLDivElement>(null);
    const [page, setPage] = useState<{
        body: HTMLElement;
        cache: EmotionCache;
    }>();
    const [ready, setReady] = useState(false);

    useLayoutEffect(() => {
        const element = box.current!;
        const watch = new ResizeObserver(() =>
            element.style.setProperty(
                '--rf-frame-scale',
                String(element.clientWidth / width)
            )
        );
        watch.observe(element);
        return () => watch.disconnect();
    }, [width]);

    const open = async ({
        currentTarget
    }: React.SyntheticEvent<HTMLIFrameElement>) => {
        const inside = currentTarget.contentDocument;
        if (!inside) return;
        for (const name of SHARED) {
            const value = document.documentElement.getAttribute(name);
            if (value !== null)
                inside.documentElement.setAttribute(name, value);
        }
        const styles = copyStyles(inside);
        setPage({ body: inside.body, cache: materialCache(inside.head) });
        await styles;
        setReady(true);
    };

    useEffect(() => {
        const inside = page?.body.ownerDocument;
        if (inside) drawTheme(theme, inside);
    }, [page, theme]);

    return (
        <div
            ref={box}
            className='rf-theme-frame'
            style={{ aspectRatio: `${width} / ${height}` }}
            data-rf-ready={ready ? '' : undefined}
            aria-hidden='true'
            inert
        >
            {/* biome-ignore lint/a11y/noNoninteractiveElementInteractions: a document that has loaded is no gesture. */}
            <iframe
                title={theme.id}
                tabIndex={-1}
                width={width}
                height={height}
                srcDoc='<!doctype html>'
                onLoad={(event) => void open(event)}
            />
            {page &&
                createPortal(
                    <CacheProvider value={page.cache}>
                        <PresentationProvider theme={theme}>
                            <AmbientScope>
                                {/* Above the atmosphere, as the pages are. */}
                                <div style={{ position: 'relative' }}>
                                    {children}
                                </div>
                            </AmbientScope>
                        </PresentationProvider>
                    </CacheProvider>,
                    page.body
                )}
        </div>
    );
};
