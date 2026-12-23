import classNames from 'classnames';
import { BaseItemKind } from 'lib/tesserafin-sdk/generated/models/base-item-kind';
import React, {
    type FC,
    type PropsWithChildren,
    type HTMLAttributes,
    useEffect,
    useRef,
    StrictMode
} from 'react';

import autoFocuser from 'components/autoFocuser';
import viewManager from 'components/viewManager/viewManager';
import { setDocumentTitle } from 'utils/documentTitle';

type CustomPageProps = {
    id: string;
    /** What the browser tab shows. Without a title it shows the name of the server. */
    title?: string | null;
    isNowPlayingBarEnabled?: boolean;
    isThemeMediaSupported?: boolean;
    shouldAutoFocus?: boolean;
    /** Item kinds whose backdrops to show, or `splashscreen` for the server's branding image. */
    backDropType?: (BaseItemKind | 'splashscreen')[];
};

export type PageProps = CustomPageProps &
    Omit<HTMLAttributes<HTMLDivElement>, 'title'>;

/**
 * Page component that handles hiding active non-react views, triggering the required events for
 * navigation and appRouter state updates, and setting the correct classes and data attributes.
 */
const Page: FC<PropsWithChildren<PageProps>> = ({
    children,
    id,
    className = '',
    title,
    isNowPlayingBarEnabled = true,
    isThemeMediaSupported = false,
    shouldAutoFocus = false,
    backDropType
}) => {
    const element = useRef<HTMLDivElement>(null);

    useEffect(() => {
        // hide active non-react views
        viewManager.hideView();
    }, []);

    useEffect(() => {
        setDocumentTitle(title);
    }, [title]);

    useEffect(() => {
        const event = {
            bubbles: true,
            cancelable: false,
            detail: {
                isRestored: false,
                options: {
                    enableMediaControl: isNowPlayingBarEnabled,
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
        // The router leaves the window where the previous page was scrolled to
        window.scrollTo(0, 0);
    }, [element, isNowPlayingBarEnabled, isThemeMediaSupported]);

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
                    'page',
                    { backdropPage: backDropType?.length },
                    className
                )}
                data-backdroptype={backDropType?.join(',')}
            >
                {children}
            </div>
        </StrictMode>
    );
};

export default Page;
