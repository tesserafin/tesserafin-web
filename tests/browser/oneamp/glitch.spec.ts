import type { Page } from '@playwright/test';

import { expect, test } from '../../support/test';

/**
 * OneAmp demonstrator, audio interruptions (contract §9.3 step 6, §9.5 last item before the
 * budget). Opt-in, because one run lasts minutes: `ONEAMP_GLITCH_MINUTES=10 npm run
 * test:oneamp-browser -- glitch`. Skipped when the variable is unset, so CI never runs it.
 *
 * The same Direct Play item plays twice, once on the OneAmp route and once on the bypass
 * route, with a parameter change every second on both: the same host messages, so the
 * main-thread load is identical and only the audio path differs. Three counters per run:
 *
 * - `underrunEvents`: Chromium `AudioContext.playbackStats`, frames the device asked for and
 *   the renderer did not deliver in time. Firefox has no equivalent (null).
 * - `discontinuities`: a side branch after the gain node predicts each sample of the 1 kHz sine
 *   from the previous two (x[n] = 2cos(w)x[n-1] - x[n-2]). A gain ramp leaves the residual
 *   small; a dropped or repeated block, a click or a NaN does not. One event per cluster.
 * - `clockSlip`: the largest gap between context time and wall time between two
 *   `getOutputTimestamp()` readings one second apart, so a stalled render thread is seen in
 *   both engines.
 *
 * Pass rule (§9.5): the OneAmp route is not worse than the bypass route.
 */

const FLAG = 'tesserafin.experimental.oneamp';
const MINUTES = Number(process.env.ONEAMP_GLITCH_MINUTES || 0);

interface RunResult {
    route: string;
    seconds: number;
    paramChanges: number;
    underrunEvents: number | null;
    underrunDuration: number | null;
    discontinuities: number;
    maxResidual: number;
    dropouts: number;
    clockSlipMs: number;
    states: string[];
}

const DETECTOR = `
class Detector extends AudioWorkletProcessor {
    constructor(options) {
        super();
        const w = (2 * Math.PI * options.processorOptions.hz) / sampleRate;
        this.k = 2 * Math.cos(w);
        this.th = options.processorOptions.threshold;
        this.reset();
        this.port.onmessage = (e) => {
            if (e.data === 'reset') this.reset();
            else this.port.postMessage({
                events: this.events, maxRes: this.maxRes,
                dropouts: this.dropouts, frames: this.frames
            });
        };
    }
    reset() {
        this.p1 = 0; this.p2 = 0; this.n = 0; this.events = 0; this.maxRes = 0;
        this.since = 1e9; this.zeroRun = 0; this.dropouts = 0; this.frames = 0;
    }
    process(inputs) {
        const ch = inputs[0] && inputs[0][0];
        if (!ch) return true;
        for (let i = 0; i < ch.length; i++) {
            const x = ch[i];
            const res = Math.abs(x - (this.k * this.p1 - this.p2));
            if (this.n > 2) {
                if (!(res <= this.maxRes)) this.maxRes = res;
                if (!(res <= this.th)) {
                    if (this.since > 256) this.events++;
                    this.since = 0;
                }
            }
            this.since++;
            this.p2 = this.p1; this.p1 = x; this.n++;
            if (x === 0) { if (++this.zeroRun === 64) this.dropouts++; } else this.zeroRun = 0;
        }
        this.frames += ch.length;
        return true;
    }
}
registerProcessor('glitch-detector', Detector);
`;

type Win = {
    oneampHarness: {
        play(url: string, o?: Record<string, unknown>): Promise<void>;
        element(): HTMLAudioElement;
        state(): { state: string } | null;
        graphInfo(): { route: string } | null;
        graphNodes(): { context: AudioContext; gainNode: GainNode } | null;
        host(): {
            setBypass(on: boolean): void;
            setParams(p: Record<string, unknown>): void;
        } | null;
    };
    __glitch?: {
        node: AudioWorkletNode;
        read(): Promise<{
            events: number;
            maxRes: number;
            dropouts: number;
            frames: number;
        }>;
    };
};

async function open(page: Page) {
    await page.addInitScript((key) => localStorage.setItem(key, '1'), FLAG);
    await page.goto('/__component__/oneamp/');
    await page.waitForFunction(() => 'oneampHarness' in window);
}

async function waitState(page: Page, state: string) {
    await expect
        .poll(
            () =>
                page.evaluate(
                    () =>
                        (window as unknown as Win).oneampHarness.state()
                            ?.state ?? null
                ),
            { timeout: 15_000 }
        )
        .toBe(state);
}

async function run(page: Page, bypass: boolean): Promise<RunResult> {
    await page.evaluate(
        async ([src, file]) => {
            const w = window as unknown as Win;
            await w.oneampHarness.play(file as string);
            const deadline = performance.now() + 15_000;
            let nodes = w.oneampHarness.graphNodes();
            while (!nodes && performance.now() < deadline) {
                await new Promise((r) => setTimeout(r, 100));
                nodes = w.oneampHarness.graphNodes();
            }
            if (!nodes) throw new Error('no graph');
            const { context, gainNode } = nodes;
            const url = URL.createObjectURL(
                new Blob([src as string], { type: 'text/javascript' })
            );
            await context.audioWorklet.addModule(url);
            const node = new AudioWorkletNode(context, 'glitch-detector', {
                numberOfInputs: 1,
                numberOfOutputs: 0,
                channelCount: 1,
                channelCountMode: 'explicit',
                processorOptions: { hz: 1000, threshold: 0.02 }
            });
            gainNode.connect(node);
            w.__glitch = {
                node,
                read: () =>
                    new Promise((resolve) => {
                        node.port.onmessage = (e) => resolve(e.data);
                        node.port.postMessage('read');
                    })
            };
        },
        [DETECTOR, '/__audio__/long.wav']
    );
    await waitState(page, 'active');
    if (bypass) {
        await page.evaluate(() =>
            (window as unknown as Win).oneampHarness.host()?.setBypass(true)
        );
        await waitState(page, 'bypassed');
    }
    // Let the route settle (the bypass toggle itself is a known ~2 ms discontinuity, L7).
    await page.waitForTimeout(2000);

    return page.evaluate(
        async (seconds) => {
            const w = window as unknown as Win;
            const g = w.__glitch;
            const nodes = w.oneampHarness.graphNodes();
            if (!g || !nodes) throw new Error('detector not attached');
            const ctx = nodes.context as AudioContext & {
                playbackStats?: {
                    underrunEvents: number;
                    underrunDuration: number;
                };
            };
            const stats0 = ctx.playbackStats
                ? {
                      e: ctx.playbackStats.underrunEvents,
                      d: ctx.playbackStats.underrunDuration
                  }
                : null;
            g.node.port.postMessage('reset');
            const states = new Set<string>();
            let changes = 0;
            let slip = 0;
            let prev = ctx.getOutputTimestamp();
            for (let s = 0; s < seconds; s++) {
                // A parameter change every second: preamp and one EQ band, alternating.
                const odd = s % 2 === 1;
                w.oneampHarness.host()?.setParams({
                    preamp: odd ? -6 : -3,
                    eqEnabled: true,
                    eqBands: [0, 0, 0, 0, 0, odd ? 3 : -3, 0, 0, 0, 0]
                });
                changes++;
                await new Promise((r) => setTimeout(r, 1000));
                const ts = ctx.getOutputTimestamp();
                if (
                    prev.contextTime !== undefined &&
                    ts.contextTime !== undefined &&
                    prev.performanceTime !== undefined &&
                    ts.performanceTime !== undefined
                ) {
                    const dc = (ts.contextTime - prev.contextTime) * 1000;
                    const dp = ts.performanceTime - prev.performanceTime;
                    slip = Math.max(slip, Math.abs(dp - dc));
                }
                prev = ts;
                states.add(w.oneampHarness.state()?.state ?? 'none');
            }
            const d = await g.read();
            const stats1 = ctx.playbackStats;
            return {
                route: w.oneampHarness.graphInfo()?.route ?? 'none',
                seconds: d.frames / ctx.sampleRate,
                paramChanges: changes,
                underrunEvents:
                    stats0 && stats1 ? stats1.underrunEvents - stats0.e : null,
                underrunDuration:
                    stats0 && stats1
                        ? stats1.underrunDuration - stats0.d
                        : null,
                discontinuities: d.events,
                maxResidual: d.maxRes,
                dropouts: d.dropouts,
                clockSlipMs: Math.round(slip * 10) / 10,
                states: [...states]
            };
        },
        Math.round(MINUTES * 60)
    );
}

test.describe('audio interruptions (opt-in)', () => {
    test.skip(!MINUTES, 'set ONEAMP_GLITCH_MINUTES to run');

    test('OneAmp route is not worse than the bypass route', async ({
        browser
    }, info) => {
        test.setTimeout((2 * MINUTES * 60 + 120) * 1000);
        const results: RunResult[] = [];
        for (const bypass of [false, true]) {
            // A fresh page per route: no state carried from one run to the other.
            const page = await browser.newPage();
            await open(page);
            results.push(await run(page, bypass));
            await page.close();
        }
        const [oneamp, plain] = results;
        const line = JSON.stringify({
            browser: info.project.name,
            oneamp,
            bypass: plain
        });
        console.log(`[glitch] ${line}`);
        await info.attach('glitch.json', {
            body: line,
            contentType: 'application/json'
        });

        expect(oneamp.route).toBe('oneamp');
        expect(plain.route).toBe('bypass');
        expect(oneamp.states).toEqual(['active']);
        // Every second of the run was rendered and measured.
        expect(oneamp.seconds).toBeGreaterThan(MINUTES * 60 - 5);
        expect(plain.seconds).toBeGreaterThan(MINUTES * 60 - 5);
        expect(oneamp.dropouts).toBe(0);
        if (oneamp.underrunEvents !== null && plain.underrunEvents !== null) {
            expect(oneamp.underrunEvents).toBeLessThanOrEqual(
                plain.underrunEvents
            );
        }
        expect(oneamp.discontinuities).toBeLessThanOrEqual(
            plain.discontinuities
        );
    });
});
