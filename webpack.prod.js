const path = require('path');
const { merge } = require('webpack-merge');

const common = require('./webpack.common');
const { bootModules } = require('./webpack.delivery-budget.json');
const {
    DeliveryStatsPlugin
} = require('./scripts/lib/delivery-stats-plugin.cjs');

module.exports = merge(common, {
    mode: 'production',
    entry: {
        ...common.entry,
        serviceworker: './serviceworker.js'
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
