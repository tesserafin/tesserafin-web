const path = require('path');
const MinimizerPlugin = require('minimizer-webpack-plugin');
const { merge } = require('webpack-merge');

const common = require('./webpack.common');
const { bootModules } = require('./webpack.delivery-budget.json');
const {
    DeliveryStatsPlugin
} = require('./scripts/lib/delivery-stats-plugin.cjs');

module.exports = merge(common, {
    mode: 'production',
    optimization: {
        // Terser, because the minifier of webpack 5.114 writes invalid code (`a || b ?? c`)
        minimizer: [
            new MinimizerPlugin({
                minify: {
                    implementation: MinimizerPlugin.terserMinify,
                    options: { compress: { passes: 2 } }
                }
            })
        ]
    },
    plugins: [
        // For `npm run verify:delivery-budget`. Not in dist: nobody downloads it.
        new DeliveryStatsPlugin({
            outputPath: path.resolve(__dirname, 'delivery-stats/stats.json'),
            bootModules
        })
    ],
    // The size limits are those of webpack.delivery-budget.json
    performance: { hints: false }
});
