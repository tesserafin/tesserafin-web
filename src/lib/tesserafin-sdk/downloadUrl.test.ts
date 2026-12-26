import axios from 'axios';
import { describe, expect, it } from 'vitest';

import { TesserafinApi } from './client';
import { getItemDownloadUrl } from './downloadUrl';

describe('getItemDownloadUrl', () => {
    it('carries a capability for that file alone, and never the access token', async () => {
        const asked: unknown[] = [];
        const http = axios.create({
            adapter: async (config) => {
                asked.push(config.url, JSON.parse(config.data));
                return {
                    data: { Value: 'one-file' },
                    status: 200,
                    statusText: 'OK',
                    headers: {},
                    config
                };
            }
        });
        const api = new TesserafinApi(
            'https://media.example/base',
            { name: 'Tesserafin Web', version: '0.0.0' },
            { name: 'test', id: 'device' },
            'secret-token',
            http
        );

        const url = await getItemDownloadUrl(api, { itemId: 'item-1' });

        expect(url).toBe(
            'https://media.example/base/Items/item-1/Download?playbackCapability=one-file'
        );
        expect(asked).toEqual([
            'https://media.example/base/Playback/Capabilities',
            {
                PlaySessionId: 'download',
                ItemId: 'item-1',
                Scopes: ['Download']
            }
        ]);
    });
});
