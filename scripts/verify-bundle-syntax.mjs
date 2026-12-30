#!/usr/bin/env node
/**
 * Checks that a browser can read every script of the last production build. A minifier that writes
 * invalid code breaks only the pages that load that file, and the build itself says nothing.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { Script } from 'node:vm';

const DIST = resolve(import.meta.dirname, '../dist');
// The others are copied as they are published, and some are modules
const BUILT = /\.(bundle|chunk)\.js$/;

if (!existsSync(DIST)) {
    console.error('No build to check: run `npm run build:production` first.');
    process.exit(1);
}

const files = readdirSync(DIST, { recursive: true }).filter((name) =>
    BUILT.test(name)
);
const problems = files.flatMap((name) => {
    try {
        new Script(readFileSync(join(DIST, name), 'utf8'));
        return [];
    } catch (error) {
        return [`${name}: ${error.message}`];
    }
});

if (files.length === 0) problems.push('no script in dist');
if (problems.length > 0) {
    console.error(`Refused:\n- ${problems.join('\n- ')}`);
    process.exit(1);
}
console.log(`${files.length} scripts can be read.`);
