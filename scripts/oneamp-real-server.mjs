#!/usr/bin/env node
/**
 * OneAmp demonstrator against a real server (contract §9.4, issue #388 step 7).
 *
 * Run inside the server repo's rig, which builds and seeds a real server and exports
 * TESSERAFIN_E2E_BASE_URL/USER/PASSWORD:
 *
 *   ci/serve-e2e.sh --webdir <this repo>/dist --datadir <dir> \
 *     --exec 'ONEAMP_MUSIC_DIR=<dir> ONEAMP_SERVER_LOG_DIR=<dir>/log \
 *             node <this repo>/scripts/oneamp-real-server.mjs'
 *
 * ONEAMP_MUSIC_DIR must hold three 120 s stereo tracks: `01 Direct Track.flac` (Direct Play),
 * `02 Mp2 Track.mka` (MP2 in Matroska) and `03 Ac3 Track.mka` (AC-3 in Matroska), both of which
 * a browser cannot decode, so the server transcodes them. The script adds them as a Music
 * library, then, for each browser, with the flag on:
 *
 *  1. Direct Play → OneAmp `active`;
 *  2. a transcode over HLS (the client's first audio output profile) → not routed through OneAmp,
 *     `/Sessions` reports Transcode, the server log has a new ffmpeg line, progress advances,
 *     a seek lands, and the audio is audible;
 *  4. back to Direct Play → `active` again, without a reload;
 *  3. opt-in (ONEAMP_PROGRESSIVE=1): the same over progressive HTTP, in a context without HLS
 *     (no MediaSource, no native HLS), followed by 4. again. Off by default: the Web client has
 *     no progressive session route yet (see the step in runBrowser);
 *  5. Direct Play then transcode while the OneAmp module is still loading (its requests held
 *     back) → the transcode never routes through OneAmp.
 *
 * Then, flag off: Direct Play makes no OneAmp request and adds no AudioWorklet module.
 *
 * Fixture level: ffmpeg's `sine` source is at 1/8 full scale and the tracks add -6 dB, so the
 * expected RMS at unity gain (normalisation off) is 0.0625/sqrt(2) = 0.044; a check accepts 0.03-0.06.
 *
 * Audibility: the Direct Play route is measured with an analyser after the last gain node (the
 * node before the destination). A transcode builds no graph (nothing is captured), so it is
 * measured in Chromium through `captureStream()`, which leaves the element's own output alone;
 * Firefox's `mozCaptureStream()` would mute the element, so there the evidence is a playing,
 * unmuted element whose time advances. Prints one JSON report; exits 1 on any failed check.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, firefox } from '@playwright/test';

const BASE = process.env.TESSERAFIN_E2E_BASE_URL;
const USER = process.env.TESSERAFIN_E2E_USER;
const PASSWORD = process.env.TESSERAFIN_E2E_PASSWORD ?? '';
const MUSIC_DIR = process.env.ONEAMP_MUSIC_DIR;
const LOG_DIR = process.env.ONEAMP_SERVER_LOG_DIR;
const BROWSERS = (process.env.ONEAMP_BROWSERS || 'chromium,firefox').split(',');
const FLAG = 'tesserafin.experimental.oneamp';

if (!BASE || !USER || !MUSIC_DIR || !LOG_DIR) {
    console.error(
        'needs TESSERAFIN_E2E_BASE_URL, TESSERAFIN_E2E_USER, ONEAMP_MUSIC_DIR, ONEAMP_SERVER_LOG_DIR'
    );
    process.exit(2);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const checks = [];
function check(name, ok, detail) {
    checks.push({ name, ok: Boolean(ok), detail });
    console.log(
        `${ok ? 'PASS' : 'FAIL'} ${name}${detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`
    );
}

// ---------- API ----------
const AUTH_BASE =
    'MediaBrowser Client="oneamp-rig", Device="oneamp-rig", DeviceId="oneamp-rig", Version="0"';
let token = null;
async function api(method, path, body) {
    const res = await fetch(BASE + path, {
        method,
        headers: {
            Authorization: token ? `${AUTH_BASE}, Token="${token}"` : AUTH_BASE,
            ...(body ? { 'Content-Type': 'application/json' } : {})
        },
        body: body ? JSON.stringify(body) : undefined
    });
    if (!res.ok) throw new Error(`${method} ${path} -> ${res.status}`);
    const text = await res.text();
    return text ? JSON.parse(text) : null;
}

async function seedMusic() {
    const auth = await api('POST', '/Users/AuthenticateByName', {
        Username: USER,
        Pw: PASSWORD
    });
    token = auth.AccessToken;
    const userId = auth.User.Id;
    const q = new URLSearchParams({
        name: 'Music',
        collectionType: 'music',
        paths: MUSIC_DIR,
        refreshLibrary: 'true'
    });
    await api('POST', `/Library/VirtualFolders?${q}`, {
        LibraryOptions: { EnableRealtimeMonitor: false }
    });
    const deadline = Date.now() + 120_000;
    while (Date.now() < deadline) {
        const r = await api(
            'GET',
            `/Items?userId=${userId}&Recursive=true&IncludeItemTypes=Audio&Fields=Path`
        );
        if ((r.Items ?? []).length >= 3) {
            const by = (re) => r.Items.find((i) => re.test(i.Path ?? ''))?.Id;
            const ids = {
                direct: by(/01 Direct Track/),
                mp2: by(/02 Mp2 Track/),
                ac3: by(/03 Ac3 Track/)
            };
            if (!ids.direct || !ids.mp2 || !ids.ac3) {
                throw new Error(
                    `unexpected tracks ${JSON.stringify(r.Items.map((i) => [i.Name, i.Path]))}`
                );
            }
            return ids;
        }
        await sleep(1000);
    }
    throw new Error('the Music library never showed three tracks');
}

async function sessionFor(itemId) {
    const sessions = await api('GET', '/Sessions');
    return (
        sessions.find(
            (s) => s.NowPlayingItem?.Id === itemId && s.Client !== 'oneamp-rig'
        ) ?? null
    );
}

function serverLogText() {
    return readdirSync(LOG_DIR)
        .filter((f) => f.endsWith('.txt') || f.endsWith('.log'))
        .map((f) => readFileSync(join(LOG_DIR, f), 'utf8'))
        .join('\n');
}
const ffmpegLines = () =>
    serverLogText()
        .split('\n')
        .filter(
            (l) => /ffmpeg/i.test(l) && /TranscodeManager|Transcod/i.test(l)
        );

// ---------- page instrumentation ----------
// Records every AudioContext and gain node the app creates, so an analyser can be attached
// after the last gain node (the graph's output, contract §7.1) without reaching into modules.
const INSTRUMENT = () => {
    const w = window;
    w.__oa = { contexts: [], gains: [], modules: [] };
    const Ctx = w.AudioContext;
    if (!Ctx) return;
    if (w.AudioWorklet) {
        const addModule = w.AudioWorklet.prototype.addModule;
        w.AudioWorklet.prototype.addModule = function (url, ...a) {
            w.__oa.modules.push(String(url));
            return addModule.call(this, url, ...a);
        };
    }
    w.AudioContext = class extends Ctx {
        constructor(...a) {
            super(...a);
            w.__oa.contexts.push(this);
        }
    };
    const createGain = Ctx.prototype.createGain;
    Ctx.prototype.createGain = function (...a) {
        const g = createGain.apply(this, a);
        w.__oa.gains.push(g);
        return g;
    };
};

async function signIn(page) {
    await page.goto(`${BASE}/web/`, { waitUntil: 'domcontentloaded' });
    const end = Date.now() + 40_000;
    while (Date.now() < end) {
        // The shell can show #/home for a moment before its auth check redirects to the
        // login page: signed in only when home holds for a second with no login form.
        if (/#\/home/.test(page.url())) {
            await sleep(1000);
            if (
                /#\/home/.test(page.url()) &&
                !(await page
                    .locator('#txtManualName')
                    .isVisible()
                    .catch(() => false))
            )
                return;
        }
        const name = page.locator('#txtManualName');
        if (await name.isVisible().catch(() => false)) {
            await name.fill(USER);
            await page.locator('#txtManualPassword').fill(PASSWORD);
            await page
                .getByRole('button', { name: /^(Sign In|Se connecter)$/ })
                .first()
                .click();
            await page.waitForURL('**/#/home**', { timeout: 20_000 });
            continue;
        }
        const manual = page.getByRole('button', {
            name: /^(Manual Login|Connexion manuelle)$/
        });
        if (await manual.isVisible().catch(() => false)) await manual.click();
        await sleep(300);
    }
    throw new Error(`sign-in did not reach home (url ${page.url()})`);
}

async function playItem(page, id) {
    await page.evaluate((i) => {
        window.location.hash = `#/details?id=${i}`;
    }, id);
    const play = page
        .locator(
            '[data-detail-section="mainDetailButtons"], .rf-item-details__actions'
        )
        .getByRole('button', { name: /^(Play|Resume|Lire|Reprendre)$/ })
        .first();
    try {
        await play.waitFor({ timeout: 20_000 });
    } catch (e) {
        const shot = `${process.env.ONEAMP_SHOT_DIR || '/tmp'}/oneamp-play-${Date.now()}.png`;
        await page.screenshot({ path: shot }).catch(() => undefined);
        const buttons = await page.locator('button:visible').evaluateAll((b) =>
            b
                .map((x) =>
                    (x.getAttribute('aria-label') || x.textContent || '').trim()
                )
                .filter(Boolean)
                .slice(0, 30)
        );
        throw new Error(
            `no Play button at ${page.url()} (screenshot ${shot}; buttons ${JSON.stringify(buttons)})`
        );
    }
    await play.click();
}

async function audioState(page) {
    return page.evaluate(() => {
        const a = document.querySelector('audio');
        return a
            ? {
                  t: a.currentTime,
                  paused: a.paused,
                  muted: a.muted,
                  volume: a.volume,
                  src: a.currentSrc || a.src
              }
            : null;
    });
}

async function waitAdvancing(page, min = 1, timeout = 30_000) {
    const end = Date.now() + timeout;
    let s = null;
    while (Date.now() < end) {
        s = await audioState(page);
        if (s && !s.paused && s.t > min) return s;
        await sleep(250);
    }
    return s;
}

async function panelState(page) {
    const p = page.locator('[data-testid="oneamp-state"]');
    return (await p.count()) ? (await p.first().textContent())?.trim() : null;
}

async function waitPanel(page, re, timeout = 15_000) {
    const end = Date.now() + timeout;
    let s = null;
    while (Date.now() < end) {
        s = await panelState(page);
        if (s && re.test(s)) return s;
        await sleep(200);
    }
    return s;
}

/** RMS after the graph's last gain node (Direct Play route). */
async function graphRms(page) {
    return page.evaluate(async () => {
        const g = window.__oa.gains.at(-1);
        if (!g) return null;
        const ctx = g.context;
        const an = ctx.createAnalyser();
        an.fftSize = 8192;
        g.connect(an);
        await new Promise((r) => setTimeout(r, 500));
        const buf = new Float32Array(an.fftSize);
        let sum = 0;
        for (let i = 0; i < 10; i++) {
            an.getFloatTimeDomainData(buf);
            sum += Math.sqrt(buf.reduce((s, x) => s + x * x, 0) / buf.length);
            await new Promise((r) => setTimeout(r, 50));
        }
        g.disconnect(an);
        return sum / 10;
    });
}

/** RMS of the element's decoded output through captureStream (Chromium only). */
async function streamRms(page) {
    return page.evaluate(async () => {
        const a = document.querySelector('audio');
        if (!a?.captureStream) return null;
        const stream = a.captureStream();
        if (!stream.getAudioTracks().length) return null;
        const ctx = new AudioContext();
        const src = ctx.createMediaStreamSource(stream);
        const an = ctx.createAnalyser();
        an.fftSize = 8192;
        src.connect(an);
        await new Promise((r) => setTimeout(r, 600));
        const buf = new Float32Array(an.fftSize);
        let sum = 0;
        for (let i = 0; i < 10; i++) {
            an.getFloatTimeDomainData(buf);
            sum += Math.sqrt(buf.reduce((s, x) => s + x * x, 0) / buf.length);
            await new Promise((r) => setTimeout(r, 50));
        }
        await ctx.close();
        return sum / 10;
    });
}

/** Seeks through the now playing bar's slider, as a user does: playbackManager.seek(). */
async function seekPercent(page, pct) {
    return page.evaluate((p) => {
        const s = document.querySelector('.nowPlayingBarPositionSlider');
        if (!s) return false;
        s.value = String(p);
        s.dispatchEvent(new Event('input', { bubbles: true }));
        s.dispatchEvent(new Event('change', { bubbles: true }));
        return true;
    }, pct);
}

async function transcodeCase(page, label, id, expectHls) {
    const before = ffmpegLines().length;
    const requests = [];
    const onReq = (r) => requests.push(r.url());
    page.on('request', onReq);
    await playItem(page, id);
    const playing = await waitAdvancing(page, 2);
    check(
        `${label}: plays`,
        playing && !playing.paused && !playing.muted,
        playing
    );
    const panel = await panelState(page);
    check(
        `${label}: not routed through OneAmp`,
        !panel || !/^active/.test(panel),
        { panel }
    );
    const oaContexts = await page.evaluate(() => window.__oa.contexts.length);
    const session = await sessionFor(id);
    check(
        `${label}: /Sessions PlayMethod Transcode`,
        session?.PlayState?.PlayMethod === 'Transcode',
        {
            playMethod: session?.PlayState?.PlayMethod,
            transcoding: session?.TranscodingInfo
                ? {
                      container: session.TranscodingInfo.Container,
                      audioCodec: session.TranscodingInfo.AudioCodec,
                      reasons: session.TranscodingInfo.TranscodeReasons
                  }
                : null
        }
    );
    const lines = ffmpegLines();
    check(
        `${label}: server log has a new ffmpeg transcode line`,
        lines.length > before,
        {
            line: lines.at(-1)?.slice(0, 240)
        }
    );
    const isHls = requests.some((u) => /\.m3u8|\/hls/i.test(u));
    check(
        `${label}: delivery is ${expectHls ? 'HLS' : 'progressive'}`,
        isHls === expectHls,
        {
            src: playing?.src
                ?.replace(/api_key=[^&]+/i, 'api_key=…')
                .slice(0, 200),
            hlsRequests: requests.filter((u) => /\.m3u8/i.test(u)).length
        }
    );
    const rms = await streamRms(page);
    if (rms !== null)
        check(
            `${label}: audible (captureStream RMS)`,
            rms > 0.03 && rms < 0.06,
            { rms }
        );
    const p0 = (await sessionFor(id))?.PlayState?.PositionTicks ?? 0;
    await sleep(3000);
    const p1 = (await sessionFor(id))?.PlayState?.PositionTicks ?? 0;
    check(`${label}: progress reports advance`, p1 > p0, { p0, p1 });
    const seeked = await seekPercent(page, 50);
    const end = Date.now() + 20_000;
    let pos = 0;
    while (Date.now() < end) {
        pos = ((await sessionFor(id))?.PlayState?.PositionTicks ?? 0) / 1e7;
        if (pos > 55) break;
        await sleep(500);
    }
    const after = await waitAdvancing(page, 0, 5000);
    check(
        `${label}: seek to 50% lands`,
        seeked && pos > 55 && pos < 75 && after && !after.paused,
        {
            positionSeconds: pos
        }
    );
    page.off('request', onReq);
    return { oaContexts };
}

/** A browser without HLS: no MediaSource (so no hls.js) and no native HLS. */
const NO_HLS = () => {
    for (const k of [
        'MediaSource',
        'ManagedMediaSource',
        'WebKitMediaSource'
    ]) {
        try {
            Object.defineProperty(window, k, {
                value: undefined,
                configurable: true
            });
        } catch {
            /* ignore */
        }
    }
    const canPlayType = HTMLMediaElement.prototype.canPlayType;
    HTMLMediaElement.prototype.canPlayType = function (t) {
        return /mpegurl/i.test(String(t)) ? '' : canPlayType.call(this, t);
    };
};

async function backToDirect(page, label, id) {
    const navs = [];
    const onNav = (f) => {
        if (f === page.mainFrame()) navs.push(f.url());
    };
    page.on('framenavigated', onNav);
    await playItem(page, id);
    await waitAdvancing(page, 1);
    const s = await waitPanel(page, /^active/);
    check(`${label}: active again`, /^active/.test(s ?? ''), { panel: s });
    check(
        `${label}: no document reload`,
        navs.every((u) => /\/web\/(index\.html)?$/.test(u.split('#')[0])),
        { navs: navs.map((u) => u.split('#')[0]) }
    );
    await sleep(1500);
    const r = await graphRms(page);
    check(
        `${label}: audible at the expected gain`,
        r !== null && r > 0.03 && r < 0.06,
        { rms: r }
    );
    page.off('framenavigated', onNav);
}

async function runBrowser(name, ids) {
    const browserType = name === 'firefox' ? firefox : chromium;
    const browser = await browserType.launch(
        name === 'firefox'
            ? {
                  firefoxUserPrefs: {
                      'media.autoplay.default': 0,
                      'media.autoplay.blocking_policy': 0
                  }
              }
            : { args: ['--autoplay-policy=no-user-gesture-required'] }
    );
    const L = (s) => `[${name}] ${s}`;

    // ---- flag on ----
    const context = await browser.newContext({ locale: 'en-US' });
    await context.addInitScript(INSTRUMENT);
    await context.addInitScript((k) => localStorage.setItem(k, '1'), FLAG);
    const page = await context.newPage();
    const oneampRequests = [];
    page.on('request', (r) => {
        if (/oneamp_wasm|oneampWorklet/i.test(r.url()))
            oneampRequests.push(r.url());
    });
    await signIn(page);

    // 1. Direct Play → active
    await playItem(page, ids.direct);
    const d1 = await waitAdvancing(page, 1.5);
    const s1 = await waitPanel(page, /^active/);
    check(L('1 Direct Play: OneAmp active'), /^active/.test(s1 ?? ''), {
        panel: s1
    });
    const sess1 = await sessionFor(ids.direct);
    check(
        L('1 Direct Play: /Sessions PlayMethod DirectPlay'),
        sess1?.PlayState?.PlayMethod === 'DirectPlay',
        {
            playMethod: sess1?.PlayState?.PlayMethod
        }
    );
    await sleep(1500);
    const r1 = await graphRms(page);
    check(
        L('1 Direct Play: audible after the graph'),
        r1 !== null && r1 > 0.03 && r1 < 0.06,
        { rms: r1, element: d1 }
    );

    // 2. HLS transcode, then 4. back to Direct Play in the same document
    await transcodeCase(page, L('2 HLS transcode (MP2/mka)'), ids.mp2, true);
    await backToDirect(page, L('4 after HLS, back to Direct Play'), ids.direct);
    await context.close();

    // 3. progressive transcode, then 4. back to Direct Play. A context without HLS (no
    //    MediaSource, no native HLS): the client itself then asks for a progressive output,
    //    the path a browser without HLS takes. Rewriting the session request instead makes the
    //    client reject the plan it gets back (it deletes the session at once).
    //    Opt-in (ONEAMP_PROGRESSIVE=1): on main the Web client cannot play a progressive
    //    session at all, flag on or off. `sessionRouteOf` (src/components/playback/sessionMedia.ts)
    //    knows only `File` and `Hls/main.m3u8`, not the server's `Progressive.{container}` route,
    //    so it abandons the session ("descriptor names no route of this session").
    if (process.env.ONEAMP_PROGRESSIVE !== '1') {
        check(
            L(
                '3 progressive transcode: skipped (Web client has no progressive route)'
            ),
            true
        );
    } else {
        const ctx3 = await browser.newContext({ locale: 'en-US' });
        await ctx3.addInitScript(NO_HLS);
        await ctx3.addInitScript(INSTRUMENT);
        await ctx3.addInitScript((k) => localStorage.setItem(k, '1'), FLAG);
        const p3 = await ctx3.newPage();
        await signIn(p3);
        await playItem(p3, ids.direct);
        await waitAdvancing(p3, 1.5);
        const s3 = await waitPanel(p3, /^active/);
        check(
            L('3 no-HLS context: Direct Play OneAmp active'),
            /^active/.test(s3 ?? ''),
            { panel: s3 }
        );
        await transcodeCase(
            p3,
            L('3 progressive transcode (AC-3/mka)'),
            ids.ac3,
            false
        );
        await backToDirect(
            p3,
            L('4 after progressive, back to Direct Play'),
            ids.direct
        );
        await ctx3.close();
    }

    // 5. switch while the module is loading: a fresh context (no module cached), OneAmp
    //    requests held for 6 s, Direct Play then the transcode item before they are answered.
    const ctx5 = await browser.newContext({ locale: 'en-US' });
    await ctx5.addInitScript(INSTRUMENT);
    await ctx5.addInitScript((k) => localStorage.setItem(k, '1'), FLAG);
    const p5 = await ctx5.newPage();
    await signIn(p5);
    let held = 0;
    await p5.route(/oneamp_wasm|oneampWorklet/i, async (route) => {
        held++;
        await sleep(6000);
        await route.continue().catch(() => undefined);
    });
    await playItem(p5, ids.direct);
    await sleep(800);
    const loadingPanel = await panelState(p5);
    await playItem(p5, ids.mp2);
    const playing5 = await waitAdvancing(p5, 2);
    await sleep(7000); // past the held module: a late ready/ack must not re-route
    const s5 = await panelState(p5);
    const sess5 = await sessionFor(ids.mp2);
    check(
        L('5 switch during loading: transcode plays'),
        playing5 && !playing5.paused,
        playing5
    );
    check(
        L('5 switch during loading: PlayMethod Transcode'),
        sess5?.PlayState?.PlayMethod === 'Transcode',
        {
            playMethod: sess5?.PlayState?.PlayMethod
        }
    );
    check(
        L('5 switch during loading: never routed through OneAmp'),
        !s5 || !/^active/.test(s5),
        {
            panelWhileLoading: loadingPanel,
            panelAfter: s5,
            heldRequests: held
        }
    );
    const after5 = await waitAdvancing(p5, playing5?.t ?? 0, 5000);
    check(
        L('5 switch during loading: still playing after the late module'),
        after5 && !after5.paused,
        after5
    );
    await ctx5.close();

    // ---- flag off ----
    const ctxOff = await browser.newContext({ locale: 'en-US' });
    await ctxOff.addInitScript(INSTRUMENT);
    await ctxOff.addInitScript((k) => localStorage.removeItem(k), FLAG);
    const pOff = await ctxOff.newPage();
    const offRequests = [];
    pOff.on('request', (r) => {
        if (/oneamp_wasm|oneampWorklet/i.test(r.url()))
            offRequests.push(r.url());
    });
    await signIn(pOff);
    await playItem(pOff, ids.direct);
    const dOff = await waitAdvancing(pOff, 2);
    const off = await pOff.evaluate(() => ({
        contexts: window.__oa.contexts.length,
        modules: window.__oa.modules
    }));
    check(L('flag off: Direct Play plays'), dOff && !dOff.paused, dOff);
    check(L('flag off: no OneAmp request'), offRequests.length === 0, {
        offRequests
    });
    // Contract §9.4: flag off behaves as main. An AudioContext is expected there (the device
    // profile's channel probe, and the legacy normalisation graph, on by default as TrackGain);
    // the OneAmp worklet module is not.
    check(
        L('flag off: no AudioWorklet module added'),
        off.modules.length === 0,
        off
    );
    check(L('flag off: no dev panel'), (await panelState(pOff)) === null);
    await ctxOff.close();

    await browser.close();
    return { oneampRequests: oneampRequests.length };
}

const ids = await seedMusic();
console.log(`music seeded ${JSON.stringify(ids)}`);
for (const b of BROWSERS) {
    try {
        await runBrowser(b, ids);
    } catch (e) {
        check(
            `[${b}] run completed`,
            false,
            String(e?.stack ?? e).slice(0, 600)
        );
    }
}
const failed = checks.filter((c) => !c.ok);
console.log(
    `\n[oneamp-real-server] ${checks.length - failed.length}/${checks.length} checks passed`
);
process.exit(failed.length ? 1 : 0);
