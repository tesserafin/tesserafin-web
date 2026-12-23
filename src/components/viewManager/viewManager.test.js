// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const container = vi.hoisted(() => ({
    loadView: vi.fn(),
    tryRestoreView: vi.fn(),
    setOnBeforeChange: vi.fn(),
    reset: vi.fn()
}));

vi.mock('../viewContainer', () => ({ default: container }));
vi.mock('../focusManager', () => ({ default: { autoFocus: vi.fn() } }));
vi.mock('../layoutManager', () => ({ default: { mobile: true } }));

import { setDocumentTitle, setServerName } from 'utils/documentTitle';
import viewManager from './viewManager';

function viewWithTitle(title) {
    const view = document.createElement('div');
    if (title) view.setAttribute('data-title', title);
    return view;
}

beforeEach(() => {
    vi.stubGlobal('scrollTo', vi.fn());
    setServerName('Living room');
});

afterEach(() => vi.unstubAllGlobals());

describe('showing a view', () => {
    it('names the browser tab after the view', async () => {
        container.loadView.mockResolvedValue(viewWithTitle('Lyrics'));
        viewManager.loadView({ url: '#/lyrics' });
        await vi.waitFor(() => expect(document.title).toBe('Lyrics'));
    });

    it('falls back to the server when the view has no title', async () => {
        setDocumentTitle('Lyrics');
        container.loadView.mockResolvedValue(viewWithTitle());
        viewManager.loadView({ url: '#/list' });
        await vi.waitFor(() => expect(document.title).toBe('Living room'));
    });

    it('lets the controller of the view choose the title when it shows', async () => {
        const view = viewWithTitle('Lyrics');
        view.addEventListener('viewshow', () => setDocumentTitle('A song'));
        container.tryRestoreView.mockResolvedValue(view);
        await viewManager.tryRestoreView({ url: '#/lyrics' });
        expect(document.title).toBe('A song');
    });

    it('goes back to the top for a new view, and leaves a restored one alone', async () => {
        container.tryRestoreView.mockResolvedValue(viewWithTitle());
        await viewManager.tryRestoreView({ url: '#/list' });
        expect(window.scrollTo).not.toHaveBeenCalled();

        container.loadView.mockResolvedValue(viewWithTitle());
        viewManager.loadView({ url: '#/list' });
        await vi.waitFor(() =>
            expect(window.scrollTo).toHaveBeenCalledExactlyOnceWith(0, 0)
        );
    });
});
