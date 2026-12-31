import { createHmac } from 'node:crypto';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { expect, test } from '../support/test';
import { openItemDetail, openPlayer, signIn } from './support/b2';
import { openDashboardRoute } from './support/calls';

/**
 * An administrator adds an application in the dashboard, and the application hears what a viewer does:
 * the real server sends its signed messages to a listener of this test.
 */

interface Message {
    type: string;
    isSigned: boolean;
    item?: string;
}

test('webhooks: an application hears that a film starts, pauses, goes on and stops', async ({
    page
}) => {
    let secret = '';
    const messages: Message[] = [];
    const application = createServer((request, response) => {
        const parts: Buffer[] = [];
        request.on('data', (part: Buffer) => parts.push(part));
        request.on('end', () => {
            const text = Buffer.concat(parts).toString();
            const { type, data } = JSON.parse(text);
            const signed = `${request.headers['webhook-id']}.${request.headers['webhook-timestamp']}.${text}`;
            const signature = createHmac(
                'sha256',
                Buffer.from(secret.replace('whsec_', ''), 'base64')
            )
                .update(signed)
                .digest('base64');
            messages.push({
                type,
                isSigned:
                    request.headers['webhook-signature'] === `v1,${signature}`,
                item: data.item?.name
            });
            response.end();
        });
    });
    await new Promise<void>((resolve) =>
        application.listen(0, '127.0.0.1', resolve)
    );
    const { port } = application.address() as AddressInfo;
    const name = `Lights ${Date.now()}`;
    const row = page.getByRole('row').filter({ hasText: name });

    try {
        // Most servers are reached at an http address of the home network, where browsers have no clipboard to write to.
        await page.addInitScript(() =>
            Object.defineProperty(navigator, 'clipboard', { value: undefined })
        );
        await signIn(page);
        await openDashboardRoute(page, 'webhooks');
        await page.getByRole('button', { name: 'New webhook' }).click();
        const dialog = page.getByRole('dialog', { name: 'New webhook' });
        await dialog.getByLabel('App name').fill(name);

        // The server says no to a password in an address.
        await dialog
            .getByLabel('Webhook address')
            .fill(`http://user:password@127.0.0.1:${port}/`);
        await dialog.getByRole('button', { name: 'Create' }).click();
        await expect(dialog).toContainText('This address was not accepted');
        await dialog
            .getByLabel('Webhook address')
            .fill(`http://127.0.0.1:${port}/`);
        await expect(dialog).not.toContainText('This address was not accepted');
        await dialog.getByRole('button', { name: 'Create' }).click();

        const key = dialog.getByLabel('Signing key');
        await expect(key).toHaveValue(/^whsec_/);
        secret = await key.inputValue();
        await dialog.getByRole('button', { name: 'Copy the key' }).click();
        await dialog.getByRole('button', { name: 'OK', exact: true }).click();
        await page.getByRole('button', { name: 'New webhook' }).click();
        await dialog.getByLabel('App name').press('ControlOrMeta+V');
        await expect(dialog.getByLabel('App name')).toHaveValue(secret);
        await dialog.getByRole('button', { name: 'Cancel' }).click();

        await expect(row).toContainText('Nothing since the server started');
        await row.getByRole('button', { name: 'Send a test message' }).click();
        await expect(row).toContainText('The application received it');
        expect(messages).toEqual([
            { type: 'webhook.test', isSigned: true, item: undefined }
        ]);

        await page.goto('/web/#/home');
        await openItemDetail(page);
        await openPlayer(page);
        const heard = (type: string) =>
            expect
                .poll(() => messages.at(-1), { timeout: 15_000 })
                .toEqual({
                    type,
                    isSigned: true,
                    item: 'Smoke Test Movie'
                });
        await heard('playback.started');
        const player = page.locator('video').first();
        await player.evaluate((video: HTMLVideoElement) => video.pause());
        await heard('playback.paused');
        await player.evaluate((video: HTMLVideoElement) => video.play());
        await heard('playback.resumed');

        // A closed tab says nothing. The server notices that it is gone.
        await page.goto('about:blank');
        await heard('playback.stopped');
    } finally {
        application.close();
    }

    // Nobody there any more, and then no webhook either.
    await page.goto('/web/#/dashboard/webhooks');
    await row.getByRole('button', { name: 'Send a test message' }).click();
    await expect(row).toContainText('No answer');
    await row.getByRole('button', { name: 'Delete' }).click();
    await page
        .getByRole('dialog')
        .getByRole('button', { name: 'Delete' })
        .click();
    await expect(row).toHaveCount(0);
});
