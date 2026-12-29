import { MINIMUM_ADMINISTRATOR_PASSWORD_LENGTH } from 'constants/password';
import globalize from '../globalize';

export function changeTemporaryPassword(
    change: (current: string, next: string) => Promise<void>,
    isAdministrator: boolean
): Promise<void> {
    const dialog = document.createElement('dialog');
    const form = document.createElement('form');
    const heading = document.createElement('h2');
    heading.id = 'temporary-password-title';
    heading.textContent = globalize.translate('ChangeTemporaryPassword');
    dialog.setAttribute('aria-labelledby', heading.id);
    dialog.append(form);
    form.append(heading);

    function password(label: string, autocomplete: string) {
        const container = document.createElement('label');
        container.textContent = globalize.translate(label);
        const input = document.createElement('input');
        input.type = 'password';
        input.setAttribute('autocomplete', autocomplete);
        input.required = true;
        input.className = 'emby-input';
        container.append(input);
        form.append(container);
        return input;
    }

    const current = password('LabelCurrentPassword', 'current-password');
    const next = password('LabelNewPassword', 'new-password');
    const confirm = password('LabelNewPasswordConfirm', 'new-password');
    const error = document.createElement('p');
    error.setAttribute('role', 'alert');
    const save = document.createElement('button');
    save.type = 'submit';
    save.className = 'raised button-submit emby-button';
    save.textContent = globalize.translate('SavePassword');
    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.className = 'emby-button';
    cancel.textContent = globalize.translate('ButtonCancel');
    form.append(error, save, cancel);
    document.body.append(dialog);

    return new Promise<void>((resolve, reject) => {
        cancel.onclick = () => dialog.close();
        dialog.oncancel = (event) => {
            if (save.disabled) event.preventDefault();
        };
        dialog.onclose = () => {
            dialog.remove();
            if (dialog.returnValue === 'saved') resolve();
            else reject(new DOMException('Cancelled', 'AbortError'));
        };
        form.onsubmit = async (event) => {
            event.preventDefault();
            if (save.disabled) return;
            if (next.value !== confirm.value) {
                error.textContent = globalize.translate('PasswordMatchError');
                return;
            }
            if (!next.value.trim() || next.value === current.value) {
                error.textContent = globalize.translate(
                    'DifferentPasswordRequired'
                );
                return;
            }
            if (
                isAdministrator &&
                next.value.length < MINIMUM_ADMINISTRATOR_PASSWORD_LENGTH
            ) {
                error.textContent = globalize.translate(
                    'PasswordRequiredForAdmin'
                );
                return;
            }
            save.disabled = cancel.disabled = true;
            try {
                await change(current.value, next.value);
                dialog.close('saved');
            } catch {
                error.textContent = globalize.translate(
                    'TemporaryPasswordFailed'
                );
                save.disabled = cancel.disabled = false;
                current.focus();
            }
        };
        dialog.showModal();
    });
}
