// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest';

const go = (key: string) =>
    vi.stubGlobal('navigation', { currentEntry: { key } });
const scrollTo = (y: number) => vi.stubGlobal('scrollY', y);

beforeEach(() => {
    vi.resetModules();
    vi.unstubAllGlobals();
    go('home');
});

it('finds a page where it was left, and opens a new one at its top', async () => {
    const { latestPosition, rememberPosition } = await import('./pagePosition');
    scrollTo(400);
    go('film');
    rememberPosition();
    expect(latestPosition()).toBe(0);

    scrollTo(90);
    go('home');
    rememberPosition();
    expect(latestPosition()).toBe(400);

    go('film');
    rememberPosition();
    expect(latestPosition()).toBe(90);
});
