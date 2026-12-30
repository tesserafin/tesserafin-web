import { AxiosError } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { action } from './add';

const users = vi.hoisted(() => ({
    createUserByName: vi.fn(),
    updateUserPolicy: vi.fn(),
    deleteUser: vi.fn()
}));

vi.mock('lib/serverConnections', () => ({
    ServerConnections: { getTesserafinApi: () => ({}) }
}));
vi.mock('lib/tesserafin-sdk', () => ({ getUserApi: () => users }));
vi.mock('components/Page', () => ({ default: () => null }));

const add = (fields: Record<string, string>) => {
    const body = new FormData();
    for (const [name, value] of Object.entries(fields)) {
        body.append(name, value);
    }
    return action({
        params: {},
        request: new Request('http://localhost/', { method: 'POST', body })
    } as unknown as Parameters<typeof action>[0]);
};

const refusal = () =>
    Object.assign(new AxiosError('refused'), { response: { status: 400 } });

beforeEach(() => {
    vi.clearAllMocks();
    users.createUserByName.mockResolvedValue({
        data: {
            Id: 'kid',
            Policy: { EnableAllFolders: true, EnableContentDownloading: true }
        }
    });
    users.updateUserPolicy.mockResolvedValue({});
    users.deleteUser.mockResolvedValue({});
});

describe('adding a user', () => {
    it('opens the profile of a user who sees every library', async () => {
        const answer = await add({
            Name: ' Kid ',
            Password: 'secret',
            MustUpdatePassword: 'on',
            EnableAllFolders: 'on'
        });
        expect(users.createUserByName).toHaveBeenCalledWith({
            createUserByName: {
                Name: 'Kid',
                Password: 'secret',
                MustUpdatePassword: true
            }
        });
        expect(users.updateUserPolicy).not.toHaveBeenCalled();
        expect((answer as Response).headers.get('Location')).toBe(
            '/dashboard/users/kid/profile'
        );
    });

    it('gives only the libraries that are ticked', async () => {
        await add({ Name: 'Kid', EnabledFolders: 'films' });
        expect(users.updateUserPolicy).toHaveBeenCalledWith({
            userId: 'kid',
            userPolicy: {
                EnableAllFolders: false,
                EnabledFolders: ['films'],
                EnableContentDownloading: true
            }
        });
    });

    it('leaves no user who sees too much when the libraries are not saved', async () => {
        users.updateUserPolicy.mockRejectedValue(new Error('offline'));
        expect(await add({ Name: 'Kid' })).toEqual({
            message: 'ErrorDefault'
        });
        expect(users.deleteUser).toHaveBeenCalledWith({ userId: 'kid' });
    });

    it('does not blame the name when it is the libraries that are refused', async () => {
        users.updateUserPolicy.mockRejectedValue(refusal());
        expect(await add({ Name: 'Kid' })).toEqual({
            message: 'ErrorDefault'
        });
    });

    it('says that a user who cannot be removed again sees every library', async () => {
        users.updateUserPolicy.mockRejectedValue(new Error('offline'));
        users.deleteUser.mockRejectedValue(new Error('offline'));
        expect(await add({ Name: 'Kid' })).toEqual({
            message: 'ErrorNewUserSeesEverything'
        });
    });

    it('says that a name is refused', async () => {
        users.createUserByName.mockRejectedValue(refusal());
        expect(await add({ Name: 'Kid' })).toEqual({
            message: 'UserNameError'
        });
        expect(users.deleteUser).not.toHaveBeenCalled();
    });
});
