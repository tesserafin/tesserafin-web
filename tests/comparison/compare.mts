#!/usr/bin/env node
/**
 * The same films, on the same machine, in the web client of each server. See README.md.
 *
 *     node tests/comparison/compare.mts --media DIR --out DIR [--runs 5] [--only NAME] \
 *         [--device /dev/dri/renderD128] [--hardware vaapi] [--tesserafin IMAGE] [--jellyfin IMAGE]
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { cpus, totalmem } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';

import { type Browser, chromium, type Page } from '@playwright/test';

import { type Film, Jellyfin, type Server, Tesserafin } from './servers.mts';
import {
    install,
    isHeard,
    placeOf,
    timeOfJump,
    timeOfStart
} from './watch.mts';

/** Longer than this is a failure: nobody waits. */
const PATIENCE = 30;
/** How long the processor is watched, from the press on Play. */
const WATCHED = 30;
/** Where each run jumps to, as shares of the film. */
const JUMPS = [0.5, 0.2, 0.8];

const { values: options } = parseArgs({
    options: {
        media: { type: 'string' },
        out: { type: 'string' },
        runs: { type: 'string', default: '5' },
        only: { type: 'string', default: '' },
        device: { type: 'string' },
        hardware: { type: 'string' },
        tesserafin: {
            type: 'string',
            default: 'ghcr.io/tesserafin/server:latest'
        },
        jellyfin: { type: 'string', default: 'jellyfin/jellyfin:latest' }
    }
});

if (!options.media || !options.out) {
    console.error('--media and --out are needed: see README.md');
    process.exit(2);
}
const media = resolve(options.media);
const out = resolve(options.out);
mkdirSync(out, { recursive: true });
const films = readdirSync(media).sort();
/** The servers do not all name a film alike: its folder does. */
const filmOf = ({ Path }: Film) => basename(dirname(Path));

const { device } = options;
const servers: Server[] = [
    new Tesserafin({
        name: 'tesserafin',
        image: options.tesserafin,
        port: 18196,
        media,
        device
    }),
    new Jellyfin({
        name: 'jellyfin',
        image: options.jellyfin,
        port: 18296,
        media,
        device,
        hardware: options.hardware
    })
];

const sleep = (seconds: number) =>
    new Promise((done) => setTimeout(done, seconds * 1000));

/** How the server serves the film: from the arguments of its FFmpeg. */
function methodOf(command: string | null) {
    if (!command) return 'file as it is';
    const video = /-(?:codec|c):v(?::0)? (\S+)/.exec(command)?.[1];
    const audio = /-(?:codec|c):a(?::0)? (\S+)/.exec(command)?.[1];
    if (video !== 'copy') return `video: ${video}`;
    return audio === 'copy' ? 'new container' : `sound: ${audio}`;
}

interface Run {
    start?: number;
    jumps: number[];
    cpu?: number;
    command?: string | null;
    method?: string;
    error: string | null;
}

async function open(server: Server, chrome: Browser) {
    const context = await chrome.newContext({
        viewport: { width: 1920, height: 1080 },
        locale: 'en-US'
    });
    await install(context);
    const page = await context.newPage();
    page.setDefaultTimeout(PATIENCE * 1000);
    await server.signIn(page);
    return page;
}

async function jump(server: Server, page: Page, share: number) {
    const line = server.line(page);
    // The controls come with the mouse.
    await page.mouse.move(900, 400);
    await page.mouse.move(960, 460);
    await line.waitFor();
    const box = await line.boundingBox();
    if (!box) throw new Error('no time line');
    const { x, y, width, height } = box;
    return timeOfJump(
        page,
        () => page.mouse.click(x + width * share, y + height / 2),
        PATIENCE
    );
}

/** One film, played once: what a viewer waits for, and what it costs. */
async function play(server: Server, page: Page, item: Film) {
    const run: Run = { jumps: [], error: null };
    await server.forget(item);
    await page.goto(server.details(item));
    const button = server.playButton(page);
    await button.waitFor();
    // The page can still show the film as it was before the server forgot it.
    await sleep(1);
    const before = server.cpu();
    const begin = Date.now();
    const pressed = new Date();
    try {
        run.start = await timeOfStart(page, () => button.click(), PATIENCE);
        await sleep(1);
        if ((await placeOf(page)) > 10)
            throw new Error('not from its beginning');
        run.command = server.ffmpeg(pressed);
        run.method = methodOf(run.command);
        await sleep(WATCHED - (Date.now() - begin) / 1000);
        run.cpu = server.cpu() - before;
        if (!(await isHeard(page))) throw new Error('no sound');
        for (const share of JUMPS) {
            run.jumps.push(await jump(server, page, share));
            const wanted = (item.RunTimeTicks / 1e7) * share;
            if (Math.abs((await placeOf(page)) - wanted) > 3)
                throw new Error('jumped elsewhere');
            await sleep(3);
        }
    } catch (error) {
        run.error = String(error).split('\n')[0];
        await page
            .screenshot({
                path: join(out, `${server.name}-${filmOf(item)}.png`)
            })
            // The error above says more.
            .catch(() => {});
    }
    await page.goBack();
    await sleep(3);
    return run;
}

const browser = await chromium.launch();
const report = {
    date: new Date().toISOString(),
    machine: {
        processor: cpus()[0].model,
        threads: cpus().length,
        memory: Math.round(totalmem() / 1e9),
        kernel: execFileSync('uname', ['-r'], { encoding: 'utf8' }).trim(),
        device: device ?? null
    },
    browser: `Chromium ${browser.version()}`,
    patience: PATIENCE,
    watched: WATCHED,
    servers: {} as Record<string, object>,
    films: {} as Record<string, Record<string, Run[]>>
};
const save = () =>
    writeFileSync(join(out, 'results.json'), JSON.stringify(report, null, 2));

try {
    const pages = new Map<Server, Page>();
    for (const server of servers) {
        const start = await server.start();
        const scan = await server.setUp(films.length);
        const page = await open(server, browser);
        report.servers[server.name] = {
            image: server.image,
            version: await server.version(),
            hardware: server.hardware ?? null,
            start,
            scan,
            memory: server.memory()
        };
        pages.set(server, page);
        // Each measures the network at its first film: that one does not count.
        await play(server, page, server.items[0]);
        console.log(report.servers[server.name]);
    }

    for (const name of films.filter((film) => film.includes(options.only))) {
        report.films[name] = {};
        for (const server of servers) report.films[name][server.name] = [];
        for (let run = 0; run < Number(options.runs); run++) {
            // One after the other, and not always the same one first.
            const order = run % 2 ? [...servers].reverse() : servers;
            for (const server of order) {
                const item = server.items.find((film) => filmOf(film) === name);
                const page = pages.get(server);
                if (!item || !page) throw new Error(`${name}: not read`);
                const result = await play(server, page, item);
                report.films[name][server.name].push(result);
                console.log(
                    name,
                    server.name,
                    result.error ??
                        `${result.method} start=${result.start?.toFixed(2)} jumps=${result.jumps.map((jumped) => jumped.toFixed(2))} cpu=${result.cpu?.toFixed(1)}`
                );
                save();
            }
        }
    }
} finally {
    save();
    for (const server of servers) {
        try {
            writeFileSync(join(out, `${server.name}.log`), server.logs());
        } catch {
            // It did not start.
        }
        server.remove();
    }
    await browser.close();
}
