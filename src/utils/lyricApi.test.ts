import globalAxios, { type InternalAxiosRequestConfig } from 'axios';
import { describe, expect, it } from 'vitest';

import { createTesserafinApi } from 'lib/tesserafin-sdk/client';
import type { LyricApi } from 'lib/tesserafin-sdk/generated/api/lyric-api';

import { getLyricApi } from './lyricApi';

async function capture(call: (lyrics: LyricApi) => Promise<unknown>) {
    const requests: InternalAxiosRequestConfig[] = [];
    const axios = globalAxios.create({
        adapter: async (config) => {
            requests.push(config);
            return {
                data: {},
                status: 200,
                statusText: 'OK',
                headers: {},
                config
            };
        }
    });
    const api = createTesserafinApi(
        'https://server.test/base',
        'lyric-token',
        { name: 'Browser', id: 'device' },
        undefined,
        axios
    );
    await call(getLyricApi(api));

    expect(requests).toHaveLength(1);
    const [request] = requests;
    expect(request.headers.get('Authorization')).toBe(api.authorizationHeader);
    expect(api.authorizationHeader).toContain('lyric-token');
    return request;
}

describe('getLyricApi', () => {
    it.each<[string, string, string, (lyrics: LyricApi) => Promise<unknown>]>([
        [
            'reads lyrics',
            'get',
            '/Audio/item-1/Lyrics',
            (lyrics) => lyrics.getLyrics({ itemId: 'item-1' })
        ],
        [
            'searches remote lyrics',
            'get',
            '/Audio/item-1/RemoteSearch/Lyrics',
            (lyrics) => lyrics.searchRemoteLyrics({ itemId: 'item-1' })
        ],
        [
            'downloads remote lyrics',
            'post',
            '/Audio/item-1/RemoteSearch/Lyrics/remote-1',
            (lyrics) =>
                lyrics.downloadRemoteLyrics({
                    itemId: 'item-1',
                    lyricId: 'remote-1'
                })
        ]
    ])(
        '%s with an authenticated request',
        async (_name, method, path, call) => {
            const request = await capture(call);

            expect(request.method).toBe(method);
            expect(request.url).toBe(`https://server.test/base${path}`);
        }
    );

    it('uploads the file text unchanged, as plain text', async () => {
        const text = '[00:01.00]"Été" & more\n';
        const request = await capture((lyrics) =>
            lyrics.uploadLyrics({
                itemId: 'item-1',
                fileName: 'my song.lrc',
                // The uploader sends the text it read from the file, not a File.
                body: text as unknown as File
            })
        );

        const url = new URL(request.url ?? '');
        expect(request.method).toBe('post');
        expect(url.origin + url.pathname).toBe(
            'https://server.test/base/Audio/item-1/Lyrics'
        );
        expect(url.searchParams.get('fileName')).toBe('my song.lrc');
        expect(request.headers.get('Content-Type')).toBe('text/plain');
        expect(request.data).toBe(text);
    });
});
