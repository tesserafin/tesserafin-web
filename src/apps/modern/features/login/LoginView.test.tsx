// @vitest-environment jsdom
import React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react-dom/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PLATFORM_DEFAULT_PRESENTATION } from 'themes/platform';
import type { LoginRecipe } from 'themes/platform/contract';
import { PresentationProvider } from 'ui/presentation/PresentationContext';

import { LoginView, type LoginUser, type LoginViewProps } from './LoginView';

vi.mock('lib/globalize', () => ({
    default: { translate: (key: string) => key }
}));

const USERS: LoginUser[] = [
    { id: 'a', name: 'Ada', hasPassword: true },
    {
        id: 'b',
        name: 'Bo',
        hasPassword: false,
        imageUrl: '/Users/b/Images/Primary'
    }
];

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
    (
        globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    container = document.createElement('div');
    document.body.appendChild(container);
    act(() => {
        root = createRoot(container);
    });
});

afterEach(() => {
    act(() => root.unmount());
    container.remove();
});

const render = (props: Partial<LoginViewProps> = {}, login?: LoginRecipe) => {
    const onSignIn = vi.fn();
    const presentation = {
        ...PLATFORM_DEFAULT_PRESENTATION,
        page: {
            ...PLATFORM_DEFAULT_PRESENTATION.page,
            login: { ...PLATFORM_DEFAULT_PRESENTATION.page.login, ...login }
        }
    };
    act(() => {
        root.render(
            <PresentationProvider
                value={{ presentation, fallbacks: [], activatable: true }}
            >
                <LoginView
                    users={USERS}
                    onSignIn={onSignIn}
                    rememberDefault
                    {...props}
                />
            </PresentationProvider>
        );
    });
    return onSignIn;
};

const button = (text: string) =>
    [...container.querySelectorAll('button')].find(
        (node) => node.textContent?.trim() === text
    ) as HTMLButtonElement;

const tile = (name: string) =>
    [...container.querySelectorAll<HTMLButtonElement>('.rf-login__user')].find(
        (node) =>
            node.querySelector('.rf-login__user-name')?.textContent === name
    ) as HTMLButtonElement;

const input = (id: string) =>
    container.querySelector<HTMLInputElement>(`#${id}`) as HTMLInputElement;

/** React tracks input values itself; set through the native setter, then fire `input`. */
const type = (element: HTMLInputElement, value: string) => {
    const setter = Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        'value'
    )?.set;
    act(() => {
        setter?.call(element, value);
        element.dispatchEvent(new Event('input', { bubbles: true }));
    });
};

const submit = () =>
    act(() => {
        container
            .querySelector('form')
            ?.dispatchEvent(
                new Event('submit', { bubbles: true, cancelable: true })
            );
    });

describe('LoginView', () => {
    it('lists the public users as tiles, image or initial', () => {
        render();
        const tiles = container.querySelectorAll('.rf-login__user');
        expect(tiles).toHaveLength(2);
        expect(tiles[0].querySelector('.rf-login__avatar')?.textContent).toBe(
            'A'
        );
        expect(
            (tiles[1].querySelector('.rf-login__avatar') as HTMLElement).style
                .backgroundImage
        ).toContain('/Users/b/Images/Primary');
        expect(container.querySelector('form')).toBeNull();
    });

    it('opens the form on the password for a user who has one', () => {
        const onSignIn = render();
        act(() => tile('Ada').click());
        expect(input('txtManualName').value).toBe('Ada');
        expect(document.activeElement).toBe(input('txtManualPassword'));
        type(input('txtManualPassword'), 'secret');
        submit();
        expect(onSignIn).toHaveBeenCalledWith('Ada', 'secret', true);
    });

    it('signs a user without a password in from the tile, leaving "remember me" alone', () => {
        const onSignIn = render();
        act(() => tile('Bo').click());
        expect(onSignIn).toHaveBeenCalledWith('Bo', '');
    });

    it('opens the manual form with no way back when the server lists nobody', () => {
        render({ users: [] });
        expect(input('txtManualName')).not.toBeNull();
        expect(button('ButtonCancel')).toBeUndefined();
        expect(input('txtManualName').getAttribute('autocomplete')).toBe(
            'username'
        );
        expect(input('txtManualPassword').getAttribute('autocomplete')).toBe(
            'current-password'
        );
    });

    it('goes back to the tiles from the manual form', () => {
        render();
        act(() => button('ButtonManualLogin').click());
        expect(input('txtManualName').value).toBe('');
        act(() => button('ButtonCancel').click());
        expect(container.querySelector('form')).toBeNull();
    });

    it('passes the unticked "remember me"', () => {
        const onSignIn = render({ users: [], rememberDefault: false });
        type(input('txtManualName'), 'ada');
        submit();
        expect(onSignIn).toHaveBeenCalledWith('ada', '', false);
    });

    it('reveals and hides the password', () => {
        render({ users: [] });
        const field = input('txtManualPassword');
        expect(field.type).toBe('password');
        const toggle = container.querySelector<HTMLButtonElement>(
            '[aria-label="ShowPassword"]'
        );
        act(() => toggle?.click());
        expect(field.type).toBe('text');
        expect(
            container
                .querySelector('[aria-label="HidePassword"]')
                ?.getAttribute('aria-pressed')
        ).toBe('true');
    });

    it('shows an error under the password, clears the password and the error on edit', () => {
        render({ users: [] });
        type(input('txtManualPassword'), 'wrong');
        render({ users: [], error: 'MessageInvalidUser' });
        expect(input('txtManualPassword').value).toBe('');
        expect(container.querySelector('[role="alert"]')?.textContent).toBe(
            'MessageInvalidUser'
        );
        type(input('txtManualPassword'), 'x');
        expect(container.querySelector('[role="alert"]')).toBeNull();
    });

    it('does not submit while busy', () => {
        const onSignIn = render({ users: [], busy: true });
        submit();
        expect(onSignIn).not.toHaveBeenCalled();
    });

    it('shows a status, not a form, while the users load', () => {
        render({ users: undefined });
        expect(container.querySelector('[role="status"]')).not.toBeNull();
        expect(container.querySelector('form')).toBeNull();
    });

    it.each([
        ['centered', false],
        ['panel', true],
        ['split', true]
    ] as const)('lays the page out as %s', (layout, onSurface) => {
        render({}, { layout });
        expect(
            container
                .querySelector('.rf-login')
                ?.getAttribute('data-rf-login-layout')
        ).toBe(layout);
        expect(
            container.querySelector(
                '.rf-login__panel[data-rf-slot="surface"]'
            ) !== null
        ).toBe(onSurface);
    });

    it.each(['cards', 'avatars', 'list'] as const)(
        'draws the users as %s',
        (users) => {
            render({}, { users });
            expect(
                container
                    .querySelector('.rf-login__users')
                    ?.getAttribute('data-rf-login-users')
            ).toBe(users);
        }
    );

    it('offers passkey sign-in only when given, and marks the username field for passkey autofill', () => {
        render({ users: [] });
        expect(button('ButtonSignInWithPasskey')).toBeUndefined();
        expect(input('txtManualName').getAttribute('autocomplete')).toBe(
            'username'
        );

        const onPasskey = vi.fn();
        render({ users: [], passkey: { onSignIn: onPasskey, autofill: true } });
        expect(input('txtManualName').getAttribute('autocomplete')).toBe(
            'username webauthn'
        );
        act(() => button('ButtonSignInWithPasskey').click());
        expect(onPasskey).toHaveBeenCalledTimes(1);

        render({ passkey: { onSignIn: onPasskey, autofill: false } });
        expect(button('ButtonSignInWithPasskey')).toBeDefined();
    });

    it('offers forgot password and change server only when given', () => {
        render({ onForgotPassword: vi.fn() });
        expect(button('ButtonForgotPassword')).toBeDefined();
        expect(button('ButtonChangeServer')).toBeUndefined();
    });
});
