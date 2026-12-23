const PRODUCT_NAME = 'Tesserafin';

let pageTitle = '';
let serverName = '';

function update() {
    document.title = pageTitle || serverName || PRODUCT_NAME;
}

/**
 * Names the browser tab after the page on screen.
 * @param title The title of the page. Without one, the tab shows the name of the server.
 */
export function setDocumentTitle(title?: string | null) {
    pageTitle = title ?? '';
    update();
}

/**
 * Gives the name of the connected server, for the pages without a title of their own.
 * @param name The name of the server.
 */
export function setServerName(name?: string | null) {
    serverName = name ?? '';
    update();
}
