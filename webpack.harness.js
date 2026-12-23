/**
 * Shared build of the browser suites that mount real modules outside the application
 * (`webpack.playerMenus.js`, `webpack.dialogFocus.js`, `webpack.oneamp.js`), so that the production
 * config never grows an entry that exists only for tests.
 */
const path = require('node:path');
const CopyPlugin = require('copy-webpack-plugin');

module.exports = {
    mode: 'development',
    devtool: false,
    output: {
        filename: 'harness.bundle.js',
        clean: true
    },
    resolve: {
        extensions: ['.tsx', '.ts', '.js'],
        // Same module roots as the app, so `ui/...`, `themes/...` and `apps/...` resolve exactly as
        // they do in production. A different resolution here would mean the harness could render a
        // different module than the app does under the same import.
        modules: [
            path.resolve(__dirname, 'src'),
            path.resolve(__dirname, 'node_modules')
        ]
    },
    module: {
        rules: [
            {
                test: /\.tsx$/,
                exclude: /node_modules/,
                use: [
                    {
                        loader: 'esbuild-loader',
                        options: { loader: 'tsx', target: 'es2020' }
                    }
                ]
            },
            {
                test: /\.ts$/,
                exclude: /node_modules/,
                use: [
                    {
                        loader: 'esbuild-loader',
                        options: { loader: 'ts', target: 'es2020' }
                    }
                ]
            },
            {
                test: /\.mjs$/,
                resolve: { fullySpecified: false },
                type: 'javascript/auto'
            },
            {
                test: /\.(sa|sc|c)ss$/i,
                use: ['style-loader', 'css-loader', 'sass-loader']
            },
            // The official themes' stylesheets name the fonts of their packages.
            {
                test: /\.woff2$/,
                type: 'asset/resource'
            }
        ]
    },
    plugins: [
        new CopyPlugin({
            patterns: [
                {
                    from: path.resolve(__dirname, 'tests/harness/index.html'),
                    to: 'index.html'
                }
            ]
        })
    ],
    performance: { hints: false },
    stats: 'errors-warnings'
};
