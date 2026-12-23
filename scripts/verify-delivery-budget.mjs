#!/usr/bin/env node
/**
 * Checks what the last production build makes a visitor download before the client can start.
 * The limits are in webpack.delivery-budget.json, the reasons in docs/tesserafin/web-delivery-budget.md.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { checkDelivery } from './lib/delivery-budget.mjs';

const ROOT = resolve(import.meta.dirname, '..');
const readJson = (path) => JSON.parse(readFileSync(join(ROOT, path), 'utf8'));

let stats;
try {
    stats = readJson('delivery-stats/stats.json');
} catch {
    console.error('No build to check: run `npm run build:production` first.');
    process.exit(1);
}

const budget = readJson('webpack.delivery-budget.json');
const { weights, problems } = checkDelivery({
    budget,
    stats,
    readFile: (name) => readFileSync(join(ROOT, 'dist', name)),
    sources: readdirSync(join(ROOT, 'src'), { recursive: true }).map(
        (path) => `./${path.replaceAll('\\', '/')}`
    )
});

for (const [tier, ceilings] of Object.entries(budget.ceilings)) {
    const parts = Object.entries(ceilings).map(
        ([unit, ceiling]) =>
            `${unit} ${Math.ceil(weights[tier][unit])} / ${ceiling}`
    );
    console.log(`${tier}: ${parts.join(', ')}`);
}
console.log('\nHeaviest files, in KiB (raw, gzip):');
for (const { name, rawKiB, gzipKiB } of weights.startup.list.slice(0, 12)) {
    const chunk = stats.startup.find(({ files }) => files.includes(name));
    const origin = chunk ? `  imported: ${chunk.imports.join(', ')}` : '';
    console.log(
        `  ${rawKiB.toFixed(1).padStart(7)} ${gzipKiB.toFixed(1).padStart(6)}  ${name}${origin}`
    );
}

if (problems.length > 0) {
    console.error(`\nRefused:\n- ${problems.join('\n- ')}`);
    process.exit(1);
}
