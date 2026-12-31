/**
 * Copies what is selected, for the pages that are not served over HTTPS: browsers keep their clipboard from them.
 * Nothing takes the focus here, as an open dialog would take it back before the copy.
 */
const copySelection = (text: string) => {
    const element = document.createElement('span');
    element.textContent = text;
    element.style.cssText =
        'position: fixed; top: 0; white-space: pre; user-select: text; -webkit-user-select: text';
    element.addEventListener('copy', (event) => {
        // The text alone, without the look of the page.
        event.clipboardData?.setData('text/plain', text);
        event.preventDefault();
    });
    document.body.append(element);
    const selection = window.getSelection();
    selection?.selectAllChildren(element);

    try {
        if (!document.execCommand('copy')) {
            throw new Error('The browser did not copy the text');
        }
    } finally {
        selection?.removeAllRanges();
        element.remove();
    }
};

/** Copies a text to the clipboard. Fails when the browser does not let it. */
export const copy = async (text: string) => {
    try {
        await navigator.clipboard.writeText(text);
    } catch {
        copySelection(text);
    }
};
