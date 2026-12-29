import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { changeTemporaryPassword } from './temporaryPassword';

vi.mock('../globalize', () => ({
    default: { translate: (key: string) => key }
}));

const originalShow = HTMLDialogElement.prototype.showModal;
const originalClose = HTMLDialogElement.prototype.close;

beforeEach(() => {
    HTMLDialogElement.prototype.showModal = function () {
        this.open = true;
    };
    HTMLDialogElement.prototype.close = function (value = '') {
        this.returnValue = value;
        this.dispatchEvent(new Event('close'));
    };
});

afterEach(() => {
    HTMLDialogElement.prototype.showModal = originalShow;
    HTMLDialogElement.prototype.close = originalClose;
});

it('cancels without submitting credentials or leaving the dialog open', async () => {
    const change = vi.fn();
    const pending = changeTemporaryPassword(change, false);
    document
        .querySelector<HTMLButtonElement>('dialog button[type="button"]')!
        .click();
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
    expect(change).not.toHaveBeenCalled();
    expect(document.querySelector('dialog')).toBeNull();
});

it('keeps the restricted session pending until a different password is accepted', async () => {
    const change = vi
        .fn()
        .mockRejectedValueOnce(new Error())
        .mockResolvedValueOnce(undefined);
    const pending = changeTemporaryPassword(change, false);
    const form = document.querySelector('dialog form') as HTMLFormElement;
    const [current, next, confirm] = form.querySelectorAll('input');
    const submit = () =>
        form.dispatchEvent(new Event('submit', { cancelable: true }));
    current.value = next.value = confirm.value = 'temporary';
    submit();
    expect(change).not.toHaveBeenCalled();
    next.value = 'personal';
    submit();
    expect(change).not.toHaveBeenCalled();
    confirm.value = next.value;
    submit();
    await vi.waitFor(() =>
        expect(form.textContent).toContain('TemporaryPasswordFailed')
    );
    submit();
    await pending;
    expect(change).toHaveBeenLastCalledWith('temporary', 'personal');
    expect(document.querySelector('dialog')).toBeNull();
});

it('asks an administrator for eight characters', async () => {
    const change = vi.fn().mockResolvedValue(undefined);
    const pending = changeTemporaryPassword(change, true);
    const form = document.querySelector('dialog form') as HTMLFormElement;
    const [current, next, confirm] = form.querySelectorAll('input');
    const submit = () =>
        form.dispatchEvent(new Event('submit', { cancelable: true }));
    current.value = 'temporary';
    next.value = confirm.value = '1234567';
    submit();
    expect(form.textContent).toContain('PasswordRequiredForAdmin');
    expect(change).not.toHaveBeenCalled();
    next.value = confirm.value = '12345678';
    submit();
    await pending;
    expect(change).toHaveBeenCalledWith('temporary', '12345678');
});
