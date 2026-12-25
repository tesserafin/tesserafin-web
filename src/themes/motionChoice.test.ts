// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest';

let reduce: boolean;
let changed: () => void;

const load = () => import('./motionChoice');

beforeEach(() => {
    vi.resetModules();
    localStorage.clear();
    reduce = false;
    window.matchMedia = vi.fn().mockImplementation(() => ({
        get matches() {
            return reduce;
        },
        addEventListener: (_: string, listener: () => void) => {
            changed = listener;
        }
    }));
});

it('follows the system, and what changes there', async () => {
    const { isMotionReduced, motionChoice } = await load();
    expect(motionChoice()).toBe('system');
    expect(isMotionReduced()).toBe(false);
    reduce = true;
    changed();
    expect(isMotionReduced()).toBe(true);
});

it('puts the choice of the viewer above the system, and keeps it', async () => {
    const { chooseMotion, isMotionReduced } = await load();
    chooseMotion('less');
    expect(isMotionReduced()).toBe(true);

    vi.resetModules();
    reduce = true;
    const next = await load();
    expect(next.motionChoice()).toBe('less');
    next.chooseMotion('full');
    expect(next.isMotionReduced()).toBe(false);
    next.chooseMotion('system');
    expect(next.isMotionReduced()).toBe(true);
});
