/** What is measured in the page: the picture that the viewer sees move, not what the server says. */

/** Runs in the page before its own scripts. */
function watchPictures() {
    const seen = [];
    let last = null;
    let watched = null;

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
        (video) =>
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
            window.comparison.before = seen.at(-1) ?? null;
            seen.length = 0;
            asked = 0;
        },
        /**
         * Milliseconds from the press to the second picture of what was asked, or null as long as it is
         * not there. After a jump, the pictures that follow the old place do not count.
         */
        answer(isJump) {
            if (!asked) return null;
            const { before } = window.comparison;
            const isNew = ({ now, mediaTime, src }) =>
                now > asked &&
                (!isJump ||
                    src !== before.src ||
                    Math.abs(
                        mediaTime - before.mediaTime - (now - before.now) / 1000
                    ) > 5);
            const [, second] = seen.filter(isNew);
            return second ? second.now - asked : null;
        },
        /** Where the film is, in seconds. */
        place: () => seen.at(-1)?.mediaTime ?? 0,
        /** Bytes of sound the browser has decoded: it plays a picture without its sound, and says nothing. */
        sound: () => watched?.webkitAudioDecodedByteCount ?? 0
    };
}

export const install = (context) => context.addInitScript(watchPictures);

/** Seconds into the film. */
export const placeOf = (page) => page.evaluate(() => window.comparison.place());

/** Whether the film is heard. */
export const isHeard = async (page) =>
    (await page.evaluate(() => window.comparison.sound())) > 0;

async function measure(page, ask, isJump, seconds) {
    await page.evaluate(() => window.comparison.begin());
    await ask();
    const handle = await page.waitForFunction(
        (jump) => window.comparison.answer(jump),
        isJump,
        { timeout: seconds * 1000, polling: 50 }
    );
    return (await handle.jsonValue()) / 1000;
}

/** Seconds from the press on Play to a picture that moves. */
export const timeOfStart = (page, ask, seconds) =>
    measure(page, ask, false, seconds);

/** Seconds from the press on the time line to a picture that moves there. */
export const timeOfJump = (page, ask, seconds) =>
    measure(page, ask, true, seconds);
