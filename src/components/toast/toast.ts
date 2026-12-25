import { settled } from 'utils/settled';

const DURATION = 3300;

let container: HTMLElement | undefined;

function getContainer() {
    if (!container) {
        container = document.createElement('div');
        container.className = 'toastContainer';
        // Announced, not only shown: a toast is how a playback recovery tells the viewer what it is doing.
        container.setAttribute('role', 'status');
        container.setAttribute('aria-live', 'polite');
        document.body.append(container);
    }
    return container;
}

/** Says something in passing. */
export default function toast(message: string | { text: string }) {
    const element = document.createElement('div');
    element.className = 'toast';
    element.setAttribute('data-rf-slot', 'toast');
    element.textContent = typeof message === 'string' ? message : message.text;
    getContainer().append(element);

    setTimeout(async () => {
        element.setAttribute('data-rf-leaving', '');
        await settled(element);
        element.remove();
    }, DURATION);
}
