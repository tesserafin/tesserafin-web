import { beforeEach, describe, expect, it, vi } from 'vitest';

const fetchLocal = vi.hoisted(() => vi.fn());
vi.mock('../../utils/fetchLocal.ts', () => ({ default: fetchLocal }));

describe('the configuration of the web client', () => {
    beforeEach(() => {
        vi.resetModules();
        fetchLocal.mockReset();
    });

    it('is read once, also by those who ask while it is on its way', async () => {
        fetchLocal.mockResolvedValue({
            ok: true,
            json: async () => ({ servers: ['a'], plugins: ['b'] })
        });
        const { getPlugins, getServers } = await import('./webSettings');
        const answers = await Promise.all([getServers(), getPlugins()]);
        expect(answers).toEqual([['a'], ['b']]);
        expect(fetchLocal).toHaveBeenCalledTimes(1);
    });

    it('is the one of the build when the file does not answer', async () => {
        vi.spyOn(console, 'warn').mockImplementation(() => {});
        fetchLocal.mockResolvedValue({ ok: false });
        const { getPlugins } = await import('./webSettings');
        expect((await getPlugins()).length).toBeGreaterThan(0);
    });
});
