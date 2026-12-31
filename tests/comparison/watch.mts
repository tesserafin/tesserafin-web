/** What is measured in the page: the picture that the viewer sees move, not what the server says. */

import type { BrowserContext, Page } from '@playwright/test';

interface Picture {
    now: number;
    mediaTime: number;
    src: string;
}

declare global {
    interface Window {
        comparison: {
            begin(): void;
            answer(isJump: boolean): number | null;
            place(): number;
            sound(): number;
        };
    }

    interface HTMLVideoElement {
        /** Only in Chromium. */
        webkitAudioDecodedByteCount?: number;
    }
}

/** Runs in the page before its own scripts. */
function watchPictures() {
    const seen: Picture[] = [];
    let before: Picture | null = null;
    let last: number | null = null;
    let watched: HTMLVideoElement | null = null;

    // A press on the mouse or a key is when the viewer asked.
    let asked = 0;
    for (const name of ['pointerdown', 'keydown']) {
        window.addEventListener(
            name,
            () => {
                asked = performance.now();
            },
            { capture: true, passive: true }
        );
    }

    const onPicture =
        (video: HTMLVideoElement): VideoFrameRequestCallback =>
        (now, { mediaTime }) => {
            if (video !== watched) return;
            if (mediaTime !== last) {
                seen.push({ now, mediaTime, src: video.currentSrc });
                last = mediaTime;
            }
            video.requestVideoFrameCallback(onPicture(video));
        };
    const look = () => {
        const video = document.querySelector('video');
        if (video && video !== watched) {
            watched = video;
            last = null;
            video.requestVideoFrameCallback(onPicture(video));
        }
        requestAnimationFrame(look);
    };
    requestAnimationFrame(look);

    window.comparison = {
        /** Forgets what was seen, before the viewer asks for something. */
        begin() {
            before = seen.at(-1) ?? before;
            seen.length = 0;
            asked = 0;
        },
        /**
         * Milliseconds from the press to the second picture of what was asked, or null as long as it is
         * not there. After a jump, the pictures that follow the old place do not count.
         */
        answer(isJump) {
            if (!asked) return null;
            const isNew = ({ now, mediaTime, src }: Picture) =>
                now > asked &&
                (!isJump ||
                    !before ||
                    src !== before.src ||
                    Math.abs(
                        mediaTime - before.mediaTime - (now - before.now) / 1000
                    ) > 5);
            const [, second] = seen.filter(isNew);
            return second ? second.now - asked : null;
        },
        /** Where the film is, in seconds. */
        place: () => (seen.at(-1) ?? before)?.mediaTime ?? 0,
        /** Bytes of sound the browser has decoded: it plays a picture without its sound, and says nothing. */
        sound: () => watched?.webkitAudioDecodedByteCount ?? 0
    };
}

export const install = (context: BrowserContext) =>
    context.addInitScript(watchPictures);

/** Seconds into the film. */
export const placeOf = (page: Page) =>
    page.evaluate(() => window.comparison.place());

/** Whether the film is heard. */
export const isHeard = async (page: Page) =>
    (await page.evaluate(() => window.comparison.sound())) > 0;

type Ask = () => Promise<void>;

async function measure(page: Page, ask: Ask, isJump: boolean, seconds: number) {
    await page.evaluate(() => window.comparison.begin());
    await ask();
    const handle = await page.waitForFunction(
        (jump) => window.comparison.answer(jump),
        isJump,
        { timeout: seconds * 1000, polling: 50 }
    );
    return Number(await handle.jsonValue()) / 1000;
}

/** Seconds from the press on Play to a picture that moves. */
export const timeOfStart = (page: Page, ask: Ask, seconds: number) =>
    measure(page, ask, false, seconds);

/** Seconds from the press on the time line to a picture that moves there. */
export const timeOfJump = (page: Page, ask: Ask, seconds: number) =>
    measure(page, ask, true, seconds);
