import { expect, test } from './support/origin-inventory';
import { seedResumePosition, signIn } from './support/b2';

/**
 * The open Home page follows the server: a change shows without a reload, although its queries stay fresh
 * for a minute.
 *
 * The change is a resume position. It travels the same way as a new library, a WebSocket message, and it
 * can be undone.
 */
test('the open Home page shows a new resume position without a reload', async ({
    page
}) => {
    let undo: (() => Promise<void>) | undefined;
    try {
        await signIn(page);
        const continueWatching = page.getByRole('heading', {
            name: 'Continue Watching'
        });
        await expect(page.getByText('My Media').first()).toBeVisible({
            timeout: 25_000
        });
        await expect(
            continueWatching,
            'precondition: nothing is in progress on this rig'
        ).toHaveCount(0);

        undo = await seedResumePosition();

        await expect(
            continueWatching,
            'the open Home page must show the new resume position on its own'
        ).toBeVisible({ timeout: 20_000 });
    } finally {
        // Only what this test did: a server that already had something in progress fails the
        // precondition, and its state is not ours to clear.
        await undo?.();
    }
});
