import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { action, Component } from './edit';

const { users, POLICY, state, loaded } = vi.hoisted(() => {
    const POLICY = {
        IsAdministrator: false,
        IsDisabled: false,
        EnableAllFolders: false,
        EnabledFolders: ['films'],
        EnableAllDevices: true,
        EnableContentDownloading: true,
        EnableRemoteAccess: true,
        EnableLiveTvAccess: true,
        MaxParentalRating: 13,
        MaxActiveSessions: 2,
        LoginAttemptsBeforeLockout: 0,
        AllowedTags: ['family'],
        AccessSchedules: [{ DayOfWeek: 'Weekend', StartHour: 9, EndHour: 20 }]
    };
    return {
        POLICY,
        users: {
            getUserById: vi.fn(),
            updateUser: vi.fn(),
            updateUserPolicy: vi.fn()
        },
        state: { isExpert: false, isRemoteOn: false, tuners: [] as object[] },
        loaded: (data: unknown) => ({ data, isPending: false, isError: false })
    };
});
const USER = { Id: 'kid', Name: 'Kid', Policy: POLICY };

vi.mock('lib/globalize', () => ({
    default: { translate: (key: string) => key }
}));
vi.mock('lib/serverConnections', () => ({
    ServerConnections: { getTesserafinApi: () => ({}) }
}));
vi.mock('lib/tesserafin-sdk', () => ({ getUserApi: () => users }));
vi.mock('hooks/api/useUser', () => ({
    QUERY_KEY: 'User',
    useUser: () => loaded({ Id: 'kid', Name: 'Kid', Policy: POLICY })
}));
vi.mock('hooks/useExpertMode', () => ({
    useExpertMode: () => [state.isExpert]
}));
vi.mock('hooks/useNamedConfiguration', () => ({
    useNamedConfiguration: (key: string) =>
        loaded(
            key === 'network'
                ? { EnableRemoteAccess: state.isRemoteOn }
                : { TunerHosts: state.tuners }
        )
}));
vi.mock('apps/dashboard/features/users/api/useLibraryMediaFolders', () => ({
    useLibraryMediaFolders: () =>
        loaded({
            Items: [
                { Id: 'films', Name: 'Films' },
                { Id: 'horror', Name: 'Horror' }
            ]
        })
}));
vi.mock('apps/dashboard/features/users/api/useParentalRatings', () => ({
    useParentalRatings: () =>
        loaded([
            { Name: 'PG-13', RatingScore: { score: 13 } },
            { Name: 'R', RatingScore: { score: 17 } }
        ])
}));
vi.mock('apps/dashboard/features/devices/api/useDevices', () => ({
    useDevices: () => loaded({ Items: [{ Id: 'tv', Name: 'TV' }] })
}));
vi.mock('apps/dashboard/features/users/components/Passkeys', () => ({
    default: () => <div />
}));
vi.mock('apps/dashboard/features/users/components/Password', () => ({
    default: () => <div />
}));
vi.mock('scripts/datetime', () => ({
    default: { getDisplayTime: (date: Date) => `${date.getHours()} h` }
}));
vi.mock('utils/query/queryClient', () => ({
    queryClient: { invalidateQueries: () => Promise.resolve() }
}));
vi.mock('components/Page', () => ({
    default: ({ children }: React.PropsWithChildren) => <div>{children}</div>
}));
vi.mock('components/loading/LoadingComponent', () => ({
    default: () => <div />
}));

let root: Root;

const fields = (name: string) => [
    ...document.querySelectorAll<HTMLInputElement>(`[name="${name}"]`)
];
const field = (name: string) => {
    const [input] = fields(name);
    if (!input) throw new Error(`${name} is not on the page`);
    return input;
};
const isShown = (name: string) => {
    for (
        let element: Element | null = field(name);
        element;
        element = element.parentElement
    ) {
        if (getComputedStyle(element).display === 'none') return false;
    }
    return true;
};
const click = (element: HTMLElement) =>
    act(async () => {
        element.click();
    });
const save = () =>
    click(document.querySelector<HTMLElement>('button[type="submit"]')!);
const saved = () => users.updateUserPolicy.mock.calls[0][0].userPolicy;

const open = async () => {
    const router = createMemoryRouter(
        [{ path: '/users/:userId/:tab', element: <Component />, action }],
        { initialEntries: ['/users/kid/profile'] }
    );
    root = createRoot(document.body.appendChild(document.createElement('div')));
    await act(async () => {
        root.render(<RouterProvider router={router} />);
    });
};

beforeEach(() => {
    vi.clearAllMocks();
    Object.assign(state, { isExpert: false, isRemoteOn: false, tuners: [] });
    users.getUserById.mockResolvedValue({ data: USER });
    users.updateUser.mockResolvedValue({});
    users.updateUserPolicy.mockResolvedValue({});
});

afterEach(async () => {
    await act(async () => root.unmount());
    document.body.replaceChildren();
});

describe('the profile of a user', () => {
    it('gives back to the server all that it got, hidden or not', async () => {
        await open();
        await save();

        expect(users.updateUserPolicy).toHaveBeenCalledTimes(1);
        expect(saved()).toMatchObject(POLICY);
        expect(users.updateUser).not.toHaveBeenCalled();
        expect(document.body.textContent).toContain('SettingsSaved');
    });

    it('shows few people what few people need', async () => {
        await open();
        for (const name of ['Name', 'EnableAllFolders', 'MaxAge']) {
            expect(isShown(name)).toBe(true);
        }
        for (const name of [
            'IsHidden',
            'MaxActiveSessions',
            'AllowedTags',
            'EnableAllDevices',
            'DayOfWeek',
            'EnableRemoteAccess',
            'EnableLiveTvAccess'
        ]) {
            expect(isShown(name)).toBe(false);
        }
    });

    it('shows the rest in expert mode, and what the server has', async () => {
        Object.assign(state, {
            isExpert: true,
            isRemoteOn: true,
            tuners: [{}]
        });
        await open();
        for (const name of [
            'IsHidden',
            'MaxActiveSessions',
            'EnableAllDevices',
            'DayOfWeek',
            'EnableRemoteAccess',
            'EnableLiveTvAccess'
        ]) {
            expect(isShown(name)).toBe(true);
        }
    });

    it('saves the libraries that are ticked', async () => {
        await open();
        expect(
            fields('EnabledFolders').map(({ value, checked }) => [
                value,
                checked
            ])
        ).toEqual([
            ['films', true],
            ['horror', false]
        ]);
        await click(fields('EnabledFolders')[1]);
        await save();
        expect(saved().EnabledFolders).toEqual(['films', 'horror']);
    });

    it('hides the list of the libraries when the user sees them all', async () => {
        await open();
        await click(field('EnableAllFolders'));
        expect(isShown('EnabledFolders')).toBe(false);
        await save();
        expect(saved()).toMatchObject({
            EnableAllFolders: true,
            EnabledFolders: []
        });
    });

    it('does not offer to disable an administrator', async () => {
        state.isExpert = true;
        await open();
        expect(fields('IsDisabled')).toHaveLength(1);
        await click(field('IsAdministrator'));
        expect(fields('IsDisabled')).toHaveLength(0);
        expect(isShown('EnableAllDevices')).toBe(false);
    });

    it('refuses hours that end before they start', async () => {
        await open();
        const body = new FormData();
        body.append('DayOfWeek', 'Everyday');
        body.append('StartHour', '20');
        body.append('EndHour', '8');
        const answer = await action({
            params: { userId: 'kid' },
            request: new Request('http://localhost/', { method: 'POST', body })
        } as unknown as Parameters<typeof action>[0]);
        expect(answer).toEqual({
            isSaved: false,
            message: 'ErrorStartHourGreaterThanEnd'
        });
        expect(users.updateUserPolicy).not.toHaveBeenCalled();
    });

    it.each([
        [400, 'AdministratorNeedsPassword'],
        [403, 'LastUserError'],
        [500, 'ErrorDefault']
    ])('says why the server answered %s', async (status, message) => {
        users.updateUserPolicy.mockRejectedValue({ response: { status } });
        await open();
        await save();
        expect(document.body.textContent).toContain(message);
        expect(document.body.textContent).not.toContain('SettingsSaved');
    });

    it('renames the user, and says when the name is refused', async () => {
        users.updateUser.mockRejectedValue({ response: { status: 400 } });
        await open();
        field('Name').value = 'Leo';
        await save();
        expect(users.updateUser).toHaveBeenCalledWith({
            userId: 'kid',
            userDto: { ...USER, Name: 'Leo' }
        });
        expect(document.body.textContent).toContain('UserNameError');
    });
});
