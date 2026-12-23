const path = require('node:path');
const { NormalModuleReplacementPlugin } = require('webpack');
const CopyPlugin = require('copy-webpack-plugin');
const harness = require('./webpack.harness');

const fixture = (name) =>
    path.resolve(__dirname, `tests/playerMenusBrowser/harness/${name}.ts`);

// Component browser rig, separate from the shipped graph. The real menu, adapters,
// focusManager, keyboardNavigation and styles run against a fixture engine/API.
module.exports = {
    ...harness,
    entry: path.resolve(
        __dirname,
        'tests/playerMenusBrowser/harness/entry.tsx'
    ),
    output: {
        ...harness.output,
        path: path.resolve(__dirname, 'tests/playerMenusBrowser/dist')
    },
    resolve: {
        ...harness.resolve,
        alias: {
            'components/playback/playbackmanager$': fixture('engine'),
            'lib/serverConnections$': fixture('services'),
            'apps/modern/features/playerPanels/playerStats$':
                fixture('services')
        }
    },
    plugins: [
        new NormalModuleReplacementPlugin(
            /(^|[/\\])(layoutManager|globalize|appSettings|inputManager)(\.[jt]s)?$/,
            (resource) => {
                const name = resource.request.match(
                    /([^/\\]+?)(?:\.[jt]s)?$/
                )[1];
                resource.request = fixture(name);
            }
        ),
        new CopyPlugin({
            patterns: [
                {
                    from: path.resolve(__dirname, 'tests/harness/index.html'),
                    to: 'index.html'
                }
            ]
        })
    ]
};
