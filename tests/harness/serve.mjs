#!/usr/bin/env node
/**
 * Static server of the component suites: one origin, one directory (`HARNESS_ROOT`), so that a
 * page of theirs can reach nothing else.
 */
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { join, normalize, resolve, sep } from 'node:path';

const ROOT = resolve(process.env.HARNESS_ROOT);
const PORT = Number(process.env.HARNESS_PORT);

const MIME = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.woff2': 'font/woff2'
};

/** Resolves a URL path inside ROOT, or null if it escapes — no traversal out of the served tree. */
function safeResolve(urlPath) {
    const relative = normalize(decodeURIComponent(urlPath)).replace(
        /^(\.\.[/\\])+/,
        ''
    );
    const target = join(ROOT, relative);
    return target === ROOT || target.startsWith(ROOT + sep) ? target : null;
}

const server = createServer((request, response) => {
    const url = new URL(request.url ?? '/', `http://127.0.0.1:${PORT}`);
    const path = url.pathname === '/' ? '/index.html' : url.pathname;

    const target = safeResolve(path);
    if (!target || !existsSync(target) || !statSync(target).isFile()) {
        response.writeHead(404, { 'content-type': 'text/plain' });
        response.end(`not found: ${path}`);
        return;
    }

    const extension = target.slice(target.lastIndexOf('.'));
    response.writeHead(200, {
        'content-type': MIME[extension] ?? 'application/octet-stream',
        'cache-control': 'no-store'
    });
    createReadStream(target).pipe(response);
});

server.listen(PORT, '127.0.0.1', () => {
    console.log(`[harness] serving ${ROOT} on http://127.0.0.1:${PORT}`);
});
