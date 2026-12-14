import axios, { type InternalAxiosRequestConfig } from 'axios';
import { expect, it, vi } from 'vitest';

import { createTesserafinApi } from './client';
import { ItemSortBy } from './generated/models/item-sort-by';
import { loadLibraryApi } from './httpApis';

it('keeps the original connection when loading an API for a request', async () => {
    const adapter = vi.fn(async (config: InternalAxiosRequestConfig) => ({
        data: { Items: [] },
        status: 200,
        statusText: 'OK',
        headers: {},
        config
    }));
    const api = createTesserafinApi(
        'https://server.test/media',
        'first-session',
        { name: 'Browser', id: 'device' },
        undefined,
        axios.create({ adapter })
    );
    const authorization = api.authorizationHeader;
    const pending = loadLibraryApi(api);
    api.update({
        basePath: 'https://other-server.test',
        accessToken: 'second-session'
    });

    const library = await pending;
    const { signal } = new AbortController();
    await library.getItems(
        {
            userId: 'user-id',
            sortBy: [ItemSortBy.SortName, ItemSortBy.DateCreated]
        },
        { signal }
    );

    expect(adapter).toHaveBeenCalledOnce();
    const [[request]] = adapter.mock.calls;
    const url = new URL(request.url!);
    expect(url.origin + url.pathname).toBe('https://server.test/media/Items');
    expect(url.searchParams.get('userId')).toBe('user-id');
    expect(url.searchParams.getAll('sortBy')).toEqual([
        'SortName',
        'DateCreated'
    ]);
    expect(request.headers.get('Authorization')).toBe(authorization);
    expect(request.signal).toBe(signal);
});
