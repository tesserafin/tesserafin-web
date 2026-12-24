import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { connections, isLoggedIn } = vi.hoisted(() => {
    const isLoggedIn = vi.fn();
    return {
        connections: {
            firstConnection: null as unknown,
            currentApiClient: () => ({ isLoggedIn }),
            connect: vi.fn()
        },
        isLoggedIn
    };
});
vi.mock('lib/serverConnections', () => ({
    ConnectionState: {},
    ServerConnections: connections
}));
vi.mock('./ConnectionErrorPage', () => ({ default: () => 'error' }));
vi.mock('./loading/LoadingComponent', () => ({ default: () => 'wait' }));

import ConnectionRequired from './ConnectionRequired';

type Level = 'admin' | 'public' | 'user' | 'wizard';

/** What the first frame of a page behind the guard shows: no effect has run yet. */
const firstFrame = (level: Level) =>
    renderToStaticMarkup(
        <MemoryRouter>
            <Routes>
                <Route element={<ConnectionRequired level={level} />}>
                    <Route index element='page' />
                </Route>
            </Routes>
        </MemoryRouter>
    );

describe('ConnectionRequired', () => {
    beforeEach(() => {
        connections.firstConnection = {};
        isLoggedIn.mockReturnValue(true);
    });

    it.each(['user', 'public'] as const)(
        'shows a %s page at once when connected',
        (level) => {
            expect(firstFrame(level)).toBe('page');
        }
    );

    it.each(['admin', 'wizard'] as const)(
        'checks a %s page with the server first',
        (level) => {
            expect(firstFrame(level)).toBe('wait');
        }
    );

    it('shows no user page to somebody who is signed out', () => {
        isLoggedIn.mockReturnValue(false);
        expect(firstFrame('user')).toBe('wait');
        expect(firstFrame('public')).toBe('page');
    });

    it('waits for the first connection', () => {
        connections.firstConnection = null;
        expect(firstFrame('public')).toBe('wait');
    });
});
