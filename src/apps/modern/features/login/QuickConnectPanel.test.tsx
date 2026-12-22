// @vitest-environment jsdom
import React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react-dom/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
    QuickConnectPanel,
    quickConnectApprovalUrl
} from './QuickConnectPanel';

vi.mock('lib/globalize', () => ({
    default: {
        translate: (key: string, ...args: unknown[]) =>
            args.length ? `${key}(${args.join(',')})` : key
    }
}));

describe('quickConnectApprovalUrl', () => {
    it.each([
        [
            'http://192.168.1.20:8096',
            'http://192.168.1.20:8096/web/#/quickconnect?code=123456'
        ],
        [
            'https://media.example.org/',
            'https://media.example.org/web/#/quickconnect?code=123456'
        ],
        [
            'https://example.org/tesserafin',
            'https://example.org/tesserafin/web/#/quickconnect?code=123456'
        ]
    ])('opens the approval page on %s', (address, expected) => {
        expect(quickConnectApprovalUrl(address, '123456')).toBe(expected);
    });

    it.each([
        'http://localhost:8096',
        'http://127.0.0.1:8096',
        'http://[::1]:8096',
        'file:///srv',
        'not a url',
        undefined
    ])('gives no address a phone cannot open: %s', (address) => {
        expect(quickConnectApprovalUrl(address, '123456')).toBeUndefined();
    });
});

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

const waiting = {
    status: 'waiting' as const,
    code: '123456',
    expiresAt: Date.now() + 60_000
};

const render = async (serverAddress?: string) => {
    // Load the lazy QR component first: how long its import takes depends on the machine.
    await import('./QrCode');
    await act(async () => {
        root.render(
            <QuickConnectPanel
                state={waiting}
                onStart={vi.fn()}
                onCancel={vi.fn()}
                serverAddress={serverAddress}
            />
        );
        // Let React pick up the lazy component.
        await new Promise((resolve) => setTimeout(resolve, 0));
    });
    await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 0));
    });
};

describe('QuickConnectPanel', () => {
    it('draws a QR code of the approval address next to the code', async () => {
        await render('http://192.168.1.20:8096');
        const qr = container.querySelector('svg[role="img"]');
        expect(qr?.getAttribute('aria-label')).toBe('QuickConnectQrLabel');
        expect(qr?.getAttribute('data-rf-qr-value')).toBe(
            'http://192.168.1.20:8096/web/#/quickconnect?code=123456'
        );
        expect(qr?.querySelector('path')?.getAttribute('d')).toMatch(
            /^(M\d+ \d+h1v1h-1z)+$/
        );
        expect(container.querySelector('.rf-login-qc__code')?.textContent).toBe(
            '123 456'
        );
        expect(container.textContent).toContain('QuickConnectScanHelp');
    });

    it('shows only the code when the server is reached through loopback', async () => {
        await render('http://localhost:8096');
        expect(container.querySelector('svg')).toBeNull();
        expect(container.textContent).toContain('QuickConnectSignInHelp');
        expect(container.querySelector('.rf-login-qc__code')?.textContent).toBe(
            '123 456'
        );
    });
});
