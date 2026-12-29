#!/usr/bin/env node
/**
 * The static server of the browser suites: one origin, so that a page can reach nothing else.
 *
 *   /                 dist/, the production build
 *   /__component__/   tests/browser/dist/, the component bundles of webpack.config.js
 *   /__audio__/       the WAV files of oneamp/fixtures.mjs
 *   /__fixtures__/    readers/fixtures/
 *   /__harness__/     readers/harness/
 *   /__journeys__/    journeys/fixtures/
 *   /__vendor__/      the reader libraries, as installed
 */
import { createReadStream, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { join, resolve, sep } from 'node:path';

import { AUDIO, writeAudio } from './oneamp/fixtures.mjs';

const PORT = Number(process.env.BROWSER_SUITE_PORT || 4320);
const HERE = import.meta.dirname;
const REPO = resolve(HERE, '../..');

const MOUNTS = {
    '/__component__/': join(HERE, 'dist'),
    '/__audio__/': AUDIO,
    '/__fixtures__/': join(HERE, 'readers/fixtures'),
    '/__harness__/': join(HERE, 'readers/harness'),
    '/__journeys__/': join(HERE, 'journeys/fixtures'),
    '/__vendor__/pdfjs/': join(REPO, 'node_modules/pdfjs-dist/build'),
    '/__vendor__/epubjs/': join(REPO, 'node_modules/epubjs/dist'),
    // EPUB.js expects JSZip on the page.
    '/__vendor__/jszip/': join(REPO, 'node_modules/jszip/dist'),
    '/': join(REPO, 'dist')
};

const TYPES = {
    css: 'text/css; charset=utf-8',
    epub: 'application/epub+zip',
    html: 'text/html; charset=utf-8',
    js: 'text/javascript; charset=utf-8',
    json: 'application/json; charset=utf-8',
    map: 'application/json; charset=utf-8',
    mjs: 'text/javascript; charset=utf-8',
    pdf: 'application/pdf',
    png: 'image/png',
    svg: 'image/svg+xml',
    wasm: 'application/wasm',
    wav: 'audio/wav',
    webm: 'video/webm',
    woff2: 'font/woff2'
};

// `style-src` allows `blob:` because EPUB.js gives a book its own style sheets that way.
const POLICY = [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
    "worker-src 'self' blob:",
    "style-src 'self' 'unsafe-inline' blob:",
    "img-src 'self' data: blob:",
    "connect-src 'self'"
].join('; ');

/** The file of an address, or null when there is none in its folder. */
function find(path) {
    const prefix = Object.keys(MOUNTS).find((mount) => path.startsWith(mount));
    const root = MOUNTS[prefix];
    const name = decodeURIComponent(path.slice(prefix.length));
    const file = join(
        root,
        name.endsWith('/') || !name ? `${name}index.html` : name
    );
    if (!file.startsWith(root + sep)) return null;
    const size = statSync(file, { throwIfNoEntry: false })?.size;
    return size === undefined ? null : { file, size };
}

writeAudio();

createServer((request, response) => {
    const { pathname } = new URL(request.url, 'http://localhost');
    const found = find(pathname);
    if (!found) {
        response.writeHead(404).end(`not found: ${pathname}\n`);
        return;
    }

    const { file, size } = found;
    const headers = {
        'accept-ranges': 'bytes',
        'cache-control': 'no-store',
        'content-security-policy': POLICY,
        'content-type':
            TYPES[file.slice(file.lastIndexOf('.') + 1)] ??
            'application/octet-stream'
    };
    // `<audio>` asks for ranges when it seeks.
    const range = /^bytes=(\d+)-(\d*)$/.exec(request.headers.range ?? '');
    if (range && Number(range[1]) < size) {
        const start = Number(range[1]);
        const end = Math.min(Number(range[2] || size), size - 1);
        response.writeHead(206, {
            ...headers,
            'content-length': end - start + 1,
            'content-range': `bytes ${start}-${end}/${size}`
        });
        createReadStream(file, { start, end }).pipe(response);
        return;
    }
    response.writeHead(200, { ...headers, 'content-length': size });
    createReadStream(file).pipe(response);
}).listen(PORT, '127.0.0.1');
