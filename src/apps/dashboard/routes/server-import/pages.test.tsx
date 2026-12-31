// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import {
    createMemoryRouter,
    type RouteObject,
    RouterProvider
} from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
    type AdoptionSessionDto,
    AdoptionSessionState
} from 'lib/tesserafin-sdk';

import { Component as ReviewPage } from './review';
import { Component as SessionPage } from './session';

const { sessions } = vi.hoisted(() => ({
    sessions: {} as Record<string, unknown>
}));

vi.mock('lib/globalize', () => ({
    default: { translate: (key: string) => key }
}));
vi.mock('components/Page', () => ({
    default: ({ children }: React.PropsWithChildren) => <main>{children}</main>
}));
vi.mock('components/loading/LoadingComponent', () => ({ default: () => null }));
vi.mock('lib/serverConnections', () => ({ ServerConnections: {} }));
vi.mock('hooks/useUsers', () => ({ useUsers: () => ({ data: [] }) }));
vi.mock('apps/dashboard/features/serverImport/api/useImportSession', () => ({
    useImportSession: (id: string) => ({
        data: sessions[id],
        isPending: false,
        isError: false
    })
}));
vi.mock('apps/dashboard/features/serverImport/api/useBuildPlan', () => ({
    useBuildPlan: () => ({ mutate: vi.fn(), error: null })
}));
vi.mock('apps/dashboard/features/serverImport/api/useImportReport', () => ({
    useImportReport: () => ({ data: undefined })
}));
vi.mock('apps/dashboard/features/serverImport/api/useImportPlan', () => ({
    useImportPlan: () => ({ data: { Accounts: [] }, isPending: false }),
    usePlanRecords: () => ({ data: undefined })
}));

let root: Root;
const open = async (routes: RouteObject[], address: string) => {
    const router = createMemoryRouter(routes, { initialEntries: [address] });
    await act(async () => root.render(<RouterProvider router={router} />));
    return router;
};
const captured = (folder: string): AdoptionSessionDto => ({
    SourceUrl: 'http://source',
    State: AdoptionSessionState.Captured,
    SuggestedMapping: {
        Users: [],
        Paths: [{ Source: folder, Target: '/media' }]
    }
});
const shownFolder = () =>
    document.querySelector<HTMLInputElement>('[data-path-row] input')?.value;

describe('the pages of an import', () => {
    beforeEach(() => {
        vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
        root = createRoot(
            document.body.appendChild(document.createElement('div'))
        );
    });

    afterEach(() => {
        act(() => root.unmount());
        document.body.replaceChildren();
        vi.unstubAllGlobals();
    });

    it('shows the folders of the import that the address names', async () => {
        sessions.a = captured('/first');
        sessions.b = captured('/second');
        const router = await open(
            [{ path: '/:sessionId', element: <SessionPage /> }],
            '/a'
        );
        expect(shownFolder()).toBe('/first');

        await act(() => router.navigate('/b'));

        expect(shownFolder()).toBe('/second');
    });

    it.each([
        [AdoptionSessionState.Applied, 'ServerImportAppliedNotice'],
        [AdoptionSessionState.RollingBack, 'ServerImportStateRollingBack'],
        [AdoptionSessionState.RolledBack, 'ServerImportStateRolledBack']
    ])('says what became of a plan: %s', async (State, text) => {
        sessions.a = { State };
        await open([{ path: '/:sessionId', element: <ReviewPage /> }], '/a');

        expect(document.querySelector('[role="alert"]')?.textContent).toContain(
            text
        );
    });
});
