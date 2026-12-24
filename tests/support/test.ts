/**
 * The `test` of every browser spec. It fails when the application asks for an address that is neither the
 * server under test nor on this machine or its private network.
 */
import { BlockList, isIP } from 'node:net';

import { type Page, expect, test as base } from '@playwright/test';

/** Loopback, private and link-local addresses: a server in a container answers at its own. */
const nearby = new BlockList();
nearby.addSubnet('127.0.0.0', 8);
nearby.addSubnet('10.0.0.0', 8);
nearby.addSubnet('172.16.0.0', 12);
nearby.addSubnet('192.168.0.0', 16);
nearby.addSubnet('169.254.0.0', 16);
nearby.addAddress('::1', 'ipv6');
nearby.addSubnet('fe80::', 10, 'ipv6');
nearby.addSubnet('fc00::', 7, 'ipv6');

function isNearby(hostname: string): boolean {
    const host = hostname.replace(/^\[|\]$/g, '');
    return (
        host === 'localhost' ||
        (isIP(host) !== 0 &&
            nearby.check(host, isIP(host) === 6 ? 'ipv6' : 'ipv4'))
    );
}

export const test = base.extend<{ foreignAddresses: void }>({
    foreignAddresses: [
        async ({ context, baseURL }, use) => {
            const server = baseURL && new URL(baseURL).host;
            const foreign = new Set<string>();
            const note = (address: string) => {
                const { protocol, host, hostname, pathname } = new URL(address);
                // `data:`, `blob:`, `about:` and the like never leave the browser.
                if (!/^(http|ws)s?:$/.test(protocol)) return;
                if (host === server || isNearby(hostname)) return;
                // Without its query: the address of a stream carries a token.
                foreign.add(`${protocol}//${host}${pathname}`);
            };
            context.on('request', (request) => note(request.url()));
            // Only a page announces its WebSockets.
            const watch = (page: Page) =>
                page.on('websocket', (socket) => note(socket.url()));
            context.pages().forEach(watch);
            context.on('page', watch);

            await use();
            expect([...foreign], 'foreign addresses').toEqual([]);
        },
        { auto: true }
    ]
});

export { expect };
