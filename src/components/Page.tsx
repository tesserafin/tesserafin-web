import classNames from 'classnames';
import { BaseItemKind } from 'lib/tesserafin-sdk/generated/models/base-item-kind';
import React, {
    type FC,
    type PropsWithChildren,
    type HTMLAttributes,
    useEffect,
    useLayoutEffect,
    useRef,
    StrictMode
} from 'react';

import autoFocuser from 'components/autoFocuser';
import { arriveAt } from 'components/router/arrival';
import { latestPosition } from 'components/router/pagePosition';
import viewManager from 'components/viewManager/viewManager';
import { setDocumentTitle } from 'utils/documentTitle';

type CustomPageProps = {
    id: string;
    /** What the browser tab shows. Without a title it shows the name of the server. */
    title?: string | null;
    isThemeMediaSupported?: boolean;
    shouldAutoFocus?: boolean;
    /** Item kinds whose backdrops to show, or `splashscreen` for the server's branding image. */
    backDropType?: (BaseItemKind | 'splashscreen')[];
};

export type PageProps = CustomPageProps &
    Omit<HTMLAttributes<HTMLDivElement>, 'title'>;

/**
 * The router leaves the window where the previous page was scrolled to. First inside the page, so that
 * content which returns to the place it was left at has the last word; and before the page is
 * painted, so that no frame of it shows at the old position.
 */
const StartingPlace = () => {
    useLayoutEffect(() => {
        window.scrollTo(0, latestPosition());
    }, []);

    return null;
};

/**
 * Page component that handles hiding active non-react views, triggering the required events for
 * navigation and appRouter state updates, and setting the correct classes and data attributes.
 */
const Page: FC<PropsWithChildren<PageProps>> = ({
    children,
    id,
    className = '',
    title,
    isThemeMediaSupported = false,
    shouldAutoFocus = false,
    backDropType
}) => {
    const element = useRef<HTMLDivElement>(null);

    // Before paint, like the events below: the views of the two pages are never on screen together.
    useLayoutEffect(() => {
        // hide active non-react views
        viewManager.hideView();
    }, []);

    useEffect(() => {
        setDocumentTitle(title);
        // Another title is another page, though the same component shows it: a film, then one like it.
        if (element.current) return arriveAt(element.current);
    }, [title]);

    useLayoutEffect(() => {
        const event = {
            bubbles: true,
            cancelable: false,
            detail: {
                isRestored: false,
                options: {
                    supportsThemeMedia: isThemeMediaSupported
                }
            }
        };
        // viewbeforeshow - switches between the admin dashboard and standard themes
        element.current?.dispatchEvent(
            new CustomEvent('viewbeforeshow', event)
        );
        // pagebeforeshow - fills the sidebar of the metadata editor
        element.current?.dispatchEvent(
            new CustomEvent('pagebeforeshow', event)
        );
        // viewshow - updates state of appRouter
        element.current?.dispatchEvent(new CustomEvent('viewshow', event));
        // pageshow - shows the backdrop of the page
        element.current?.dispatchEvent(new CustomEvent('pageshow', event));
    }, [element, isThemeMediaSupported]);

    useEffect(() => {
        if (shouldAutoFocus) {
            autoFocuser.autoFocus(element.current);
        }
    }, [shouldAutoFocus]);

    return (
        <StrictMode>
            <div
                ref={element}
                id={id}
                data-role='page'
                className={classNames(
                    'page rf-page',
                    { backdropPage: backDropType?.length },
                    className
                )}
                data-backdroptype={backDropType?.join(',')}
            >
                <StartingPlace />
                {children}
            </div>
        </StrictMode>
    );
};

export default Page;
