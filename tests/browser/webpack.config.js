/**
 * The bundles of the component suites: real modules on a page of their own, with stand-ins for what
 * only the application has. The production configuration needs no entry for the tests this way.
 */
const path = require('node:path');
const { NormalModuleReplacementPlugin } = require('webpack');
const CopyPlugin = require('copy-webpack-plugin');

const ROOT = path.resolve(__dirname, '../..');
const inSuite = (suite, file) =>
    path.resolve(__dirname, suite, 'harness', file);

const esbuild = (loader) => ({
    test: new RegExp(`\\.${loader}$`),
    exclude: /node_modules/,
    loader: 'esbuild-loader',
    options: { loader, target: 'es2020' }
});

/** `standIns` replaces modules by name, wherever they are imported from. */
const component = ({ name, entry, standIns, ...config }) => ({
    name,
    mode: 'development',
    devtool: false,
    entry: inSuite(name, entry),
    output: {
        path: path.resolve(__dirname, 'dist', name),
        filename: 'component.js',
        assetModuleFilename: '[name].[hash][ext]',
        clean: true
    },
    resolve: {
        extensions: ['.tsx', '.ts', '.js'],
        // The module roots of the application, so that an import leads to the same module.
        modules: [path.join(ROOT, 'src'), path.join(ROOT, 'node_modules')]
    },
    module: {
        rules: [
            esbuild('tsx'),
            esbuild('ts'),
            {
                test: /\.mjs$/,
                resolve: { fullySpecified: false },
                type: 'javascript/auto'
            },
            {
                test: /\.(sa|sc|c)ss$/,
                oneOf: [
                    { resourceQuery: /raw/, type: 'asset/source' },
                    { use: ['style-loader', 'css-loader', 'sass-loader'] }
                ]
            },
            { test: /\.woff2$/, type: 'asset/resource' }
        ]
    },
    plugins: [
        new NormalModuleReplacementPlugin(
            new RegExp(
                `(^|[/\\\\])(${Object.keys(standIns).join('|')})(\\.[jt]sx?)?$`
            ),
            (resource) => {
                const [module] = path
                    .basename(resource.request)
                    .split(/\.[jt]sx?$/);
                resource.request = inSuite(name, standIns[module]);
            }
        ),
        new CopyPlugin({
            patterns: [
                {
                    from: path.resolve(__dirname, 'component.html'),
                    to: 'index.html'
                }
            ]
        })
    ],
    performance: { hints: false },
    stats: 'errors-warnings',
    ...config
});

const all = (file, modules) =>
    Object.fromEntries(modules.map((module) => [module, file]));

module.exports = [
    component({
        name: 'dialogs',
        mode: 'production',
        entry: 'entry.ts',
        standIns: all('adapters.ts', [
            'RootAppRouter',
            'apphost',
            'playbackmanager',
            'appRouter',
            'layoutManager',
            'appSettings',
            'globalize'
        ])
    }),
    component({
        name: 'playerMenus',
        entry: 'entry.tsx',
        standIns: {
            appSettings: 'appSettings.ts',
            globalize: 'globalize.ts',
            inputManager: 'inputManager.ts',
            layoutManager: 'layoutManager.ts',
            playbackmanager: 'engine.ts',
            playerStats: 'services.ts',
            serverConnections: 'services.ts'
        }
    }),
    component({
        name: 'oneamp',
        entry: 'entry.ts',
        standIns: all('services.ts', [
            'apphost',
            'appRouter',
            'userSettings',
            'webSettings',
            'browserDeviceProfile',
            'appSettings'
        ])
    })
];
