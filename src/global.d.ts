import type { ApiClient } from 'lib/tesserafin-sdk/sessionClient';
import type events from 'utils/events';

declare global {
    interface Window {
        ApiClient: ApiClient;
        Events: typeof events;
        NativeShell: any;
        Loading: {
            show();
            hide();
        };
    }

    interface DocumentEventMap {
        viewshow: CustomEvent;
    }

    const __COMMIT_SHA__: string;
    const __JF_BUILD_VERSION__: string;
    const __PACKAGE_JSON_NAME__: string;
    const __PACKAGE_JSON_VERSION__: string;
    const __USE_SYSTEM_FONTS__: boolean;
    const __WEBPACK_SERVE__: boolean;
}
