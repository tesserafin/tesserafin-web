import axios, { type InternalAxiosRequestConfig } from 'axios';
import { afterEach, expect, it, vi } from 'vitest';

import { createTesserafinApi } from './client';
import { ServerMessageType } from './serverMessages';

class BrowserSocket extends EventTarget {
    static readonly OPEN = 1;
    readyState = 0;
    send = vi.fn();

    constructor(readonly url: URL) {
        super();
        sockets.push(this);
    }

    open() {
        this.readyState = BrowserSocket.OPEN;
        this.dispatchEvent(new Event('open'));
    }

    close() {
        this.readyState = 3;
        this.dispatchEvent(new Event('close'));
    }
}

const sockets: BrowserSocket[] = [];

function connection(
    mint: (config: InternalAxiosRequestConfig) => unknown | Promise<unknown>
) {
    vi.stubGlobal('WebSocket', BrowserSocket);
    return createTesserafinApi(
        'https://server.test/media',
        'test-session',
        { id: 'browser', name: 'Browser' },
        undefined,
        axios.create({
            adapter: async (config) => ({
                data: await mint(config),
                headers: {},
                status: 200,
                statusText: 'OK',
                config
            })
        })
    );
}

afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    sockets.length = 0;
});

it('shares a ticket-only socket and mints a fresh ticket after a close', async () => {
    vi.useFakeTimers();
    let next = 0;
    const mint = vi.fn((config: InternalAxiosRequestConfig) => {
        expect(config.method).toBe('post');
        expect(config.url).toBe('https://server.test/media/WebSocket/Tickets');
        expect(config.headers.get('Authorization')).toContain(
            'Token="test-session"'
        );
        expect(config.data).toBeUndefined();
        return { Value: `ticket-${++next}` };
    });
    const api = connection(mint);
    const receive = vi.fn();
    const unsubscribe = api.subscribe([ServerMessageType.Sessions], receive);
    const unsubscribeOther = api.subscribe(
        [ServerMessageType.UserDataChanged],
        vi.fn()
    );
    try {
        await vi.waitFor(() => expect(sockets).toHaveLength(1));
        expect(mint).toHaveBeenCalledTimes(1);
        expect(sockets[0].url.href).toBe(
            'wss://server.test/media/socket?webSocketTicket=ticket-1'
        );
        sockets[0].open();
        expect(sockets[0].send).toHaveBeenCalledWith(
            JSON.stringify({ MessageType: 'SessionsStart', Data: '0,1000' })
        );
        const message = { MessageType: ServerMessageType.Sessions, Data: [] };
        sockets[0].dispatchEvent(
            new MessageEvent('message', { data: JSON.stringify(message) })
        );
        expect(receive).toHaveBeenCalledWith(message);
        sockets[0].close();
        await vi.advanceTimersByTimeAsync(1000);
        await vi.waitFor(() => expect(sockets).toHaveLength(2));
        expect(sockets[1].url.search).toBe('?webSocketTicket=ticket-2');
        sockets[1].open();
        expect(sockets[1].send).toHaveBeenCalledTimes(1);
    } finally {
        unsubscribe();
        unsubscribeOther();
    }
});

it('stays alive for as long as the server asks', async () => {
    vi.useFakeTimers();
    const api = connection(() => ({ Value: 'ticket' }));
    const unsubscribe = api.subscribe(
        [ServerMessageType.UserDataChanged],
        vi.fn()
    );
    await vi.waitFor(() => expect(sockets).toHaveLength(1));
    const [socket] = sockets;
    socket.open();
    const ask = (seconds: number) =>
        socket.dispatchEvent(
            new MessageEvent('message', {
                data: JSON.stringify({
                    MessageType: ServerMessageType.ForceKeepAlive,
                    Data: seconds
                })
            })
        );

    ask(60);
    expect(socket.send.mock.calls).toEqual([
        [JSON.stringify({ MessageType: 'KeepAlive' })]
    ]);
    await vi.advanceTimersByTimeAsync(5 * 30_000);
    expect(socket.send).toHaveBeenCalledTimes(6);

    // Asked again, it answers at once and only keeps the new rhythm.
    ask(20);
    expect(socket.send).toHaveBeenCalledTimes(7);
    await vi.advanceTimersByTimeAsync(30_000);
    expect(socket.send).toHaveBeenCalledTimes(10);

    unsubscribe();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(socket.send).toHaveBeenCalledTimes(10);
});

it('refuses empty tickets and retries only while subscribed', async () => {
    vi.useFakeTimers();
    const mint = vi
        .fn()
        .mockReturnValueOnce({})
        .mockReturnValue({ Value: 'retry-ticket' });
    const api = connection(mint);
    const unsubscribe = api.subscribe(
        [ServerMessageType.UserDataChanged],
        vi.fn()
    );
    try {
        await vi.waitFor(() => expect(mint).toHaveBeenCalledTimes(1));
        expect(sockets).toHaveLength(0);
        await vi.advanceTimersByTimeAsync(1000);
        await vi.waitFor(() => expect(sockets).toHaveLength(1));
        expect(sockets[0].url.search).toBe('?webSocketTicket=retry-ticket');
    } finally {
        unsubscribe();
    }
});

it('cancels a pending ticket when the session signs out', async () => {
    let complete: (data: { Value: string }) => void = () => undefined;
    const reply = new Promise((resolve) => {
        complete = resolve;
    });
    const mint = vi.fn(() => reply);
    const api = connection(mint);
    const unsubscribe = api.subscribe(
        [ServerMessageType.UserDataChanged],
        vi.fn()
    );
    await vi.waitFor(() => expect(mint).toHaveBeenCalledTimes(1));
    api.update({ accessToken: '' });
    complete({ Value: 'old-session-ticket' });
    await reply;
    expect(sockets).toHaveLength(0);
    unsubscribe();
});
