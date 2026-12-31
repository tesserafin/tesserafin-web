import { expect, test } from '../support/test';
import {
    type FormFactor,
    type ThemeName,
    adminUserId,
    applyFormFactor,
    describeFocus,
    expectTvLayout,
    openItemDetail,
    seedResumePosition,
    signIn,
    useTheme
} from './support/b2';

/**
 * Resuming a film by keyboard starts it at the stored position, in both themes and at every form factor.
 * The position is read from the media element at its first `playing` event: a player that asks for the
 * right offset and then plays from zero fails.
 *
 * The position is stored through the API. Stopping the film would not store one: the server marks an item
 * shorter than five minutes as played.
 */

const SEEDED_SECONDS = 0.5; // seedResumePosition writes 5_000_000 ticks
const FORM_FACTORS: FormFactor[] = ['desktop', 'mobile', 'tv'];
const THEME_NAMES: ThemeName[] = ['classic', 'glass'];

test.describe('resuming by keyboard', () => {
    for (const theme of THEME_NAMES) {
        for (const factor of FORM_FACTORS) {
            test(`${theme} at ${factor}: Resume is focusable, visibly focused, and starts at the stored position`, async ({
                page
            }) => {
                const undo = await seedResumePosition();
                try {
                    await page.addInitScript(() => {
                        document.addEventListener(
                            'playing',
                            (event) => {
                                const w = window as unknown as {
                                    __firstPlayingAt?: number;
                                };
                                if (w.__firstPlayingAt === undefined) {
                                    w.__firstPlayingAt = (
                                        event.target as HTMLMediaElement
                                    ).currentTime;
                                }
                            },
                            true
                        );
                    });
                    await applyFormFactor(page, factor);
                    const userId = await adminUserId();
                    await signIn(page);
                    await useTheme(page, userId, theme);
                    if (factor === 'tv') await expectTvLayout(page);

                    await openItemDetail(page);
                    const resume = page
                        .locator('[data-detail-section="mainDetailButtons"]')
                        .getByRole('button', { name: /^(Resume|Reprendre)\b/ });
                    await expect(
                        resume,
                        'a stored position must surface a Resume control'
                    ).toBeVisible({ timeout: 25_000 });

                    // The browser draws the focus of a script only after a key, as on a TV.
                    await page.keyboard.press('Tab');
                    await resume.focus();
                    const focus = await describeFocus(page);
                    expect(
                        focus.focusVisible,
                        `Resume must show visible focus (${JSON.stringify(focus)})`
                    ).toBe(true);

                    const reachedPlayer = page.waitForURL(/#\/video/, {
                        timeout: 30_000
                    });
                    await page.keyboard.press('Enter');
                    await reachedPlayer;

                    await expect
                        .poll(
                            () =>
                                page.evaluate(
                                    () =>
                                        (
                                            window as unknown as {
                                                __firstPlayingAt?: number;
                                            }
                                        ).__firstPlayingAt ?? null
                                ),
                            {
                                timeout: 30_000,
                                message: 'the player must start playing'
                            }
                        )
                        .toBeGreaterThanOrEqual(SEEDED_SECONDS - 0.1);
                } finally {
                    // The player says where it stopped as it leaves: said after the reset, that would
                    // leave the film half watched for the tests that follow.
                    const stopped = page
                        .waitForResponse(/\/Sessions\/Playing\/Stopped$/, {
                            timeout: 5_000
                        })
                        .catch(() => undefined);
                    await page.keyboard.press('Escape').catch(() => undefined);
                    await stopped;
                    await undo();
                }
            });
        }
    }
});
