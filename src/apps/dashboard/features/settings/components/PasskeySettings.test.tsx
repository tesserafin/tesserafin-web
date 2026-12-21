// @vitest-environment jsdom
import React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react-dom/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PasskeySettings, type PasskeySettingsProps } from './PasskeySettings';

vi.mock('lib/globalize', () => ({
    default: {
        translate: (key: string, ...args: unknown[]) =>
            args.length ? `${key}(${args.join('|')})` : key
    }
}));

let container: HTMLDivElement;
let root: Root;
let onValidityChange: ReturnType<typeof vi.fn<(valid: boolean) => void>>;

const HERE = {
    origin: 'https://media.example.org',
    hostname: 'media.example.org',
    isSecureContext: true
};

const render = (props: Partial<PasskeySettingsProps> = {}) =>
    act(() =>
        root.render(
            <PasskeySettings
                enabled={false}
                rpId=''
                origins={[]}
                onValidityChange={onValidityChange}
                here={HERE}
                {...props}
            />
        )
    );

const field = (name: string) =>
    container.querySelector(`[name="${name}"]`) as
        | HTMLInputElement
        | HTMLTextAreaElement;

const type = (
    element: HTMLInputElement | HTMLTextAreaElement,
    value: string
) => {
    const proto =
        element instanceof HTMLTextAreaElement
            ? HTMLTextAreaElement.prototype
            : HTMLInputElement.prototype;
    act(() => {
        Object.getOwnPropertyDescriptor(proto, 'value')?.set?.call(
            element,
            value
        );
        element.dispatchEvent(new Event('input', { bubbles: true }));
    });
};

const check = () =>
    container.querySelector('[data-rf-passkey-check]')?.textContent;

beforeEach(() => {
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
    onValidityChange = vi.fn();
});

afterEach(() => {
    act(() => root.unmount());
    container.remove();
});

describe('PasskeySettings (dashboard)', () => {
    it('blocks saving while turned on without a valid domain, with the reason under the field', () => {
        render();
        expect(onValidityChange).toHaveBeenLastCalledWith(true);

        act(() => (field('PasskeysEnabled') as HTMLInputElement).click());
        expect(onValidityChange).toHaveBeenLastCalledWith(false);
        expect(container.textContent).toContain('PasskeyDomainRequired');

        type(field('PasskeyRelyingPartyId'), '192.168.1.20');
        expect(container.textContent).toContain('PasskeyDomainNotIp');

        type(field('PasskeyRelyingPartyId'), 'media.example.org');
        expect(onValidityChange).toHaveBeenLastCalledWith(true);
    });

    it('says passkeys will work on the page open when it is an allowed address', () => {
        render({ enabled: true, rpId: 'media.example.org' });
        expect(check()).toBe(
            'PasskeyCheckWorksHere(https://media.example.org)'
        );
    });

    it('says where passkeys will work when this page is not one of the allowed addresses', () => {
        render({
            enabled: true,
            rpId: 'media.example.org',
            here: {
                origin: 'https://media.example.org:8920',
                hostname: 'media.example.org',
                isSecureContext: true
            }
        });
        expect(check()).toBe(
            'PasskeyCheckElsewhere(https://media.example.org|https://media.example.org:8920)'
        );

        type(
            field('PasskeyAllowedOrigins'),
            'https://media.example.org\nhttps://media.example.org:8920'
        );
        expect(check()).toBe(
            'PasskeyCheckWorksHere(https://media.example.org:8920)'
        );

        type(field('PasskeyAllowedOrigins'), 'http://media.example.org:8096');
        expect(check()).toBeUndefined();
        expect(container.textContent).toContain(
            'PasskeyOriginNotHttps(http://media.example.org:8096)'
        );
        expect(onValidityChange).toHaveBeenLastCalledWith(false);
    });

    it('warns that changing the domain ends the passkeys made for the old one', () => {
        render({ enabled: true, rpId: 'old.example.org' });
        expect(container.textContent).not.toContain(
            'PasskeyDomainChangeWarning'
        );
        type(field('PasskeyRelyingPartyId'), 'media.example.org');
        expect(container.textContent).toContain(
            'PasskeyDomainChangeWarning(old.example.org)'
        );
    });
});
