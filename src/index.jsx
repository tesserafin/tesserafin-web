import { debug } from 'utils/debug';

import React from 'react';
import { createRoot } from 'react-dom/client';

// NOTE: We need to import this first to initialize the connection
import { ServerConnections } from 'lib/serverConnections';

import { appHost } from './components/apphost';
import autoFocuser from './components/autoFocuser';
import { uncoverFirstPage } from 'components/splash/splash';
import { pluginManager } from './components/pluginManager';
import { appRouter } from './components/router/appRouter';
import { AppFeature } from 'constants/appFeature';
import globalize from './lib/globalize';
import { loadCoreDictionary } from 'lib/globalize/loader';
import { initialize as initializeAutoCast } from 'scripts/autocast';
import browser from './scripts/browser';
import keyboardNavigation from './scripts/keyboardNavigation';
import { getPlugins } from './scripts/settings/webSettings';
import taskButton from './scripts/taskbutton';
import { serverAddress } from './utils/dashboard';
import { setServerName } from './utils/documentTitle';
import Events from './utils/events';
import { initializeServerConnections } from './scripts/serverNotifications';

import RootApp from './RootApp';

// Import the button webcomponents for use throughout the site
// NOTE: This is a bit of a hack, files should ensure the component is imported before use
import './elements/emby-button/emby-button';
import './elements/emby-button/paper-icon-button-light';

// Import auto-running components
// NOTE: This is an anti-pattern
import './components/playback/displayMirrorManager';
import './components/themeMediaPlayer';
import './scripts/mouseManager';
import './scripts/screensavermanager';

// Import site styles
import './themes/official';
import './ui/tokens/derived.css';
import './styles/fonts.scss';
import './styles/fonts.noto.scss';
import './styles/site.scss';
import './styles/flexstyles.scss';
import './styles/scrollstyles.scss';
import './styles/focus.scss';
import './ui/components/Avatar/Avatar.scss';
import './ui/components/Badge/Badge.scss';
import './ui/components/Button/Button.scss';
import './ui/components/Field/Field.scss';
import './ui/components/IconButton/IconButton.scss';
import './ui/components/Overlay/Overlay.scss';
import './ui/components/Link/Link.scss';
import './ui/components/Loading/Loading.scss';
import './ui/components/MediaList/MediaList.scss';
import './ui/components/Message/Message.scss';
import './ui/components/Icon/Icon.scss';
import './ui/components/Nav/Nav.scss';
import './ui/components/Progress/Progress.scss';
import './ui/components/Slider/Slider.scss';
import './ui/components/Title/Title.scss';
import './ui/components/Toggle/Toggle.scss';
import './styles/livetv.scss';
import './styles/dashboard.scss';
import './styles/pageMargin.scss';
import './styles/librarybrowser.scss';

async function init() {
    // Log current version to console to help out with issue triage and debugging
    console.info(
        `[${__PACKAGE_JSON_NAME__}]
version: ${__PACKAGE_JSON_VERSION__}
commit: ${__COMMIT_SHA__}
build: ${__JF_BUILD_VERSION__}`
    );

    // Register globals used in plugins
    window.Events = Events;
    window.TaskButton = taskButton;

    // Name the browser tab after the server
    Events.on(ServerConnections, 'connected', (_e, { SystemInfo }) => {
        setServerName(SystemInfo.ServerName);
    });

    // The words, then the plugins which may name themselves with them, and the address of the server
    // are asked for together: the first page waits for the slowest, not for their sum.
    const plugins = loadCoreDictionary().then(loadPlugins);
    const address = serverAddress();

    // Initialize app host
    await appHost.init();

    // Initialize the api client
    const serverUrl = await address;
    if (serverUrl) {
        ServerConnections.initApiClient(serverUrl);
    }

    // Initialize automatic (default) cast target
    initializeAutoCast();

    // Update localization on user changes
    Events.on(
        ServerConnections,
        'localusersignedin',
        globalize.updateCurrentCulture
    );
    Events.on(
        ServerConnections,
        'localusersignedout',
        globalize.updateCurrentCulture
    );

    // Load iOS specific styles
    if (browser.iOS) {
        import('./styles/ios.scss');
    }

    // Register API request error handlers
    ServerConnections.getApiClients().forEach((apiClient) => {
        Events.off(apiClient, 'requestfail', appRouter.onRequestFail);
        Events.on(apiClient, 'requestfail', appRouter.onRequestFail);
    });
    Events.on(ServerConnections, 'apiclientcreated', (_e, apiClient) => {
        Events.off(apiClient, 'requestfail', appRouter.onRequestFail);
        Events.on(apiClient, 'requestfail', appRouter.onRequestFail);
    });

    // Start server notifications
    initializeServerConnections();

    // Everything that listens to the connection is in place: it need not wait for the plugins.
    ServerConnections.beginConnection();
    await plugins;

    // Render the app
    renderApp();

    // Load platform specific features
    loadPlatformFeatures();

    // Enable navigation controls
    keyboardNavigation.enable();
    autoFocuser.enable();
}

async function loadPlugins() {
    console.groupCollapsed('loading installed plugins');
    console.dir(pluginManager);

    let list = await getPlugins();
    if (!appHost.supports(AppFeature.RemoteControl)) {
        // Disable remote player plugins if not supported
        list = list.filter((plugin) => !plugin.startsWith('sessionPlayer'));
    }

    // add any native plugins
    if (window.NativeShell) {
        list = list.concat(window.NativeShell.getPlugins());
    }

    try {
        await Promise.all(
            list.map((plugin) => pluginManager.loadPlugin(plugin))
        );
        debug('finished loading plugins');
    } catch (e) {
        console.warn('failed loading plugins', e);
    }

    console.groupEnd('loading installed plugins');
}

function loadPlatformFeatures() {
    if (appHost.supports(AppFeature.RemoteControl)) {
        import('./components/playback/remotecontrolautoplay');
    }

    if (!browser.tv && !browser.xboxOne) {
        import('./components/playback/playbackorientation');
    }
}

function renderApp() {
    uncoverFirstPage();
    createRoot(document.getElementById('reactRoot')).render(<RootApp />);
}

init();
