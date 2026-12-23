// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';

import { queryClient } from './queryClient';

const LIBRARY = ['User', 'user-1', 'Items', 'library-1'];
const movies = { Name: 'Movies', CollectionType: 'movies' };
const failure = (status: number) => ({ response: { status } });

const read = (queryFn: () => Promise<unknown>, options = {}) =>
    queryClient.fetchQuery({ queryKey: LIBRARY, queryFn, ...options });

afterEach(() => queryClient.clear());

describe('a request the server refuses with 401', () => {
    it('fails at once and drops what an earlier request had returned', async () => {
        const queryFn = vi
            .fn()
            .mockResolvedValueOnce(movies)
            .mockRejectedValue(failure(401));
        await read(queryFn);

        await expect(read(queryFn, { staleTime: 0 })).rejects.toEqual(
            failure(401)
        );

        expect(queryFn).toHaveBeenCalledTimes(2);
        expect(queryClient.getQueryState(LIBRARY)).toMatchObject({
            status: 'error',
            data: undefined
        });
    });

    it('is asked again by the next page, once signed in', async () => {
        const queryFn = vi
            .fn()
            .mockRejectedValueOnce(failure(401))
            .mockResolvedValueOnce(movies);
        await expect(read(queryFn)).rejects.toEqual(failure(401));

        await expect(read(queryFn)).resolves.toEqual(movies);
    });
});

it('keeps what it had read when the server fails for another reason', async () => {
    const queryFn = vi
        .fn()
        .mockResolvedValueOnce(movies)
        .mockRejectedValue(failure(500));
    await read(queryFn);

    await expect(read(queryFn, { staleTime: 0, retry: false })).rejects.toEqual(
        failure(500)
    );

    expect(queryClient.getQueryData(LIBRARY)).toEqual(movies);
});
