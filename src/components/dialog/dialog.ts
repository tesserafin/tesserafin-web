import DOMPurify from 'dompurify';
import scrollHelper from 'scripts/scrollHelper';
import dialogHelper from '../dialogHelper/dialogHelper';
import layoutManager from '../layoutManager';
import '../../styles/scrollstyles.scss';
import '../formdialog.scss';

interface Answer {
    id: string;
    name: string;
    type?: 'submit' | 'cancel' | 'delete';
}

interface Question {
    title?: string | null;
    text?: string | null;
    html?: string | null;
    buttons: Answer[];
}

/**
 * Asks something, or says something that has to be read. Answers with the id of the chosen button, and
 * rejects when it is closed without one.
 */
export function show({ title, text, html, buttons }: Question) {
    const box: HTMLElement = dialogHelper.createDialog({
        removeOnClose: true,
        scrollY: false
    });
    box.classList.add('formDialog', 'dialog-ask');
    box.setAttribute('role', 'alertdialog');

    if (title) {
        const heading = document.createElement('h1');
        heading.className = 'formDialogHeaderTitle';
        heading.textContent = title;
        box.append(heading);
    }

    const message = document.createElement('div');
    message.className = 'dialogContentInner smoothScrollY';
    message.innerHTML = DOMPurify.sanitize(html || text || '');
    if (html || text) box.append(message);
    if (layoutManager.tv) scrollHelper.centerFocus.on(message, false);

    let chosen: string | undefined;
    const footer = document.createElement('div');
    footer.className = 'formDialogFooter';
    for (const { id, name, type } of buttons) {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = name;
        button.dataset.id = id;
        button.dataset.rfSlot = 'button';
        button.dataset.rfButton =
            type === 'submit' || type === 'delete' ? 'main' : 'second';
        if (type === 'delete') button.dataset.rfTone = 'danger';
        button.toggleAttribute('autofocus', id === buttons[0].id);
        button.addEventListener('click', () => {
            chosen = id;
            dialogHelper.close(box);
        });
        footer.append(button);
    }
    box.append(footer);

    return dialogHelper.open(box).then(() => {
        if (layoutManager.tv) scrollHelper.centerFocus.off(message, false);
        if (chosen === undefined) throw new Error('Closed without an answer');
        return chosen;
    });
}

export default { show };
