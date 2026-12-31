import focusManager from '../focusManager';
import browser from '../../scripts/browser';
import layoutManager from '../layoutManager';
import inputManager from '../../scripts/inputManager';
import { toBoolean } from '../../utils/string.ts';
import { hide } from '../loading/loading.ts';
import dom from '../../utils/dom';
import { settled } from '../../utils/settled';

import { history } from 'RootAppRouter';

import './dialoghelper.scss';
import '../../styles/scrollstyles.scss';

let globalOnOpenCallback;

function removeCenterFocus(dlg) {
    if (layoutManager.tv) {
        if (dlg.classList.contains('scrollX')) {
            centerFocus(dlg, true, false);
        } else if (dlg.classList.contains('smoothScrollY')) {
            centerFocus(dlg, false, false);
        }
    }
}

function tryRemoveElement(elem) {
    const parentNode = elem.parentNode;
    if (parentNode) {
        // Seeing crashes in edge webview
        try {
            parentNode.removeChild(elem);
        } catch (err) {
            console.error(
                '[dialogHelper] error removing dialog element: ' + err
            );
        }
    }
}

function DialogHashHandler(dlg, hash, resolve) {
    const self = this;
    self.originalUrl = window.location.href;
    const activeElement = document.activeElement;
    openDialogs.push(dlg);
    silenceBehind();
    let removeScrollLockOnClose = false;
    let unlisten;

    function onHashChange({ location }) {
        const dialogs = location.state?.dialogs || [];
        const shouldClose = !dialogs.includes(hash);

        if ((shouldClose || !isOpened(dlg)) && unlisten) {
            unlisten();
            unlisten = null;
        }

        if (shouldClose) {
            close(dlg);
        }
    }

    function finishClose() {
        if (unlisten) {
            unlisten();
            unlisten = null;
        }

        dlg.dispatchEvent(
            new CustomEvent('close', {
                bubbles: false,
                cancelable: false
            })
        );

        resolve({
            element: dlg
        });
    }

    function onBackCommand(e) {
        if (e.detail.command === 'back') {
            e.preventDefault();
            e.stopPropagation();
            close(dlg);
        }
    }

    function onDialogClosed() {
        if (!isHistoryEnabled(dlg)) {
            inputManager.off(dlg, onBackCommand);
        }

        if (unlisten) {
            unlisten();
            unlisten = null;
        }

        removeBackdrop(dlg);
        hide();

        dlg.classList.remove('opened');

        if (removeScrollLockOnClose) {
            document.body.classList.remove('noScroll');
        }

        if (isHistoryEnabled(dlg)) {
            const state = history.location.state || {};
            if (state.dialogs?.length > 0) {
                if (state.dialogs[state.dialogs.length - 1] === hash) {
                    unlisten = history.listen(finishClose);
                    history.back();
                } else if (state.dialogs.includes(hash)) {
                    console.warn(
                        '[dialogHelper] dialog "%s" was closed, but is not the last dialog opened',
                        hash
                    );

                    unlisten = history.listen(finishClose);

                    // Remove the closed dialog hash from the history state
                    history.replace(
                        `${history.location.pathname}${history.location.search}`,
                        {
                            ...state,
                            dialogs: state.dialogs.filter(
                                (dialog) => dialog !== hash
                            )
                        }
                    );
                }
            }
        }

        openDialogs.splice(openDialogs.indexOf(dlg), 1);
        silenceBehind();

        // Restore the opener unless another control has already received focus.
        if (
            activeElement?.isConnected &&
            (dlg.contains(document.activeElement) ||
                document.activeElement === document.body)
        ) {
            focusManager.focus(activeElement);
        }

        if (toBoolean(dlg.getAttribute('data-removeonclose'), true)) {
            removeCenterFocus(dlg);

            const dialogContainer = dlg.dialogContainer;
            if (dialogContainer) {
                tryRemoveElement(dialogContainer);
                dlg.dialogContainer = null;
            } else {
                tryRemoveElement(dlg);
            }
        }

        if (!unlisten) {
            finishClose();
        }
    }

    // Once: a dialog that stays in the page may open again, with a handler of its own.
    dlg.addEventListener('_close', onDialogClosed, { once: true });

    nameAfterTitle(dlg, hash);
    dlg.classList.remove('hide');

    addBackdropOverlay(dlg);

    dlg.classList.add('opened');
    dlg.dispatchEvent(
        new CustomEvent('open', {
            bubbles: false,
            cancelable: false
        })
    );

    if (
        dlg.getAttribute('data-lockscroll') === 'true' &&
        !document.body.classList.contains('noScroll')
    ) {
        document.body.classList.add('noScroll');
        removeScrollLockOnClose = true;
    }

    takeFocus(dlg);

    if (isHistoryEnabled(dlg)) {
        const state = history.location.state || {};
        const dialogs = state.dialogs || [];
        // Add new dialog to the list of open dialogs
        dialogs.push(hash);

        history.push(`${history.location.pathname}${history.location.search}`, {
            ...state,
            dialogs
        });

        unlisten = history.listen(onHashChange);
    } else {
        inputManager.on(dlg, onBackCommand);
    }
}

/** In the order in which they were opened. One may close while a later one is open. */
const openDialogs = [];

/** What is under a dialog can be neither reached nor read: not every screen reader heeds `aria-modal`. */
function silenceBehind() {
    const last = openDialogs
        .map((one) => one.getAttribute('aria-modal'))
        .lastIndexOf('true');
    const above = openDialogs.slice(Math.max(0, last));
    for (const one of document.querySelectorAll(
        '#reactRoot, .dialogContainer'
    )) {
        one.toggleAttribute(
            'inert',
            last >= 0 && !above.some((dialog) => one.contains(dialog))
        );
    }
}

/** A dialog is called what its title says. */
function nameAfterTitle(dlg, hash) {
    const title = dlg.querySelector(
        '.formDialogHeaderTitle, .actionSheetTitle'
    );
    if (!title) return;
    title.dataset.rfSlot = 'title';
    title.dataset.rfTitle = 'dialog';
    title.id ||= `${hash}-title`;
    dlg.setAttribute('aria-labelledby', title.id);
}

function addBackdropOverlay(dlg) {
    const backdrop = document.createElement('div');
    backdrop.classList.add('dialogBackdrop');
    backdrop.dataset.rfSlot = 'veil';

    const backdropParent = dlg.dialogContainer || dlg;
    backdropParent.parentNode.insertBefore(backdrop, backdropParent);
    dlg.backdrop = backdrop;

    let clickedElement;

    dom.addEventListener(dlg.dialogContainer || backdrop, 'mousedown', (e) => {
        clickedElement = e.target;
    });

    dom.addEventListener(
        dlg.dialogContainer || backdrop,
        'click',
        (e) => {
            if (
                e.target === dlg.dialogContainer &&
                e.target == clickedElement
            ) {
                close(dlg);
            }
        },
        {
            passive: true
        }
    );

    dom.addEventListener(
        dlg.dialogContainer || backdrop,
        'contextmenu',
        (e) => {
            if (e.target === dlg.dialogContainer) {
                // Close the application dialog menu
                close(dlg);
                // Prevent the default browser context menu from appearing
                e.preventDefault();
            }
        }
    );
}

function isHistoryEnabled(dlg) {
    return dlg.getAttribute('data-history') === 'true';
}

export function open(dlg) {
    if (globalOnOpenCallback) {
        globalOnOpenCallback(dlg);
    }

    const parent = dlg.parentNode;
    if (parent) {
        parent.removeChild(dlg);
    }

    const dialogContainer = document.createElement('div');
    dialogContainer.classList.add('dialogContainer');
    dialogContainer.appendChild(dlg);
    dlg.dialogContainer = dialogContainer;
    document.body.appendChild(dialogContainer);

    return new Promise((resolve) => {
        new DialogHashHandler(dlg, `dlg${new Date().getTime()}`, resolve);
    });
}

function isOpened(dlg) {
    return !dlg.classList.contains('hide');
}

export function close(dlg) {
    if (!isOpened(dlg) || 'rfLeaving' in dlg.dataset) return;

    dlg.dispatchEvent(
        new CustomEvent('closing', {
            bubbles: false,
            cancelable: false
        })
    );

    dlg.dataset.rfLeaving = '';
    settled(dlg).then(() => {
        focusManager.popScope(dlg);

        delete dlg.dataset.rfLeaving;
        dlg.classList.add('hide');
        dlg.dispatchEvent(
            new CustomEvent('_close', {
                bubbles: false,
                cancelable: false
            })
        );
    });
}

/** At once: what is pressed while a dialog comes is meant for it. */
function takeFocus(dlg) {
    focusManager.pushScope(dlg);

    if (dlg.getAttribute('data-autofocus') === 'true') {
        focusManager.autoFocus(dlg);
    }

    if (document.activeElement && !dlg.contains(document.activeElement)) {
        // Blur foreign element to prevent triggering of an action from the previous scope
        document.activeElement.blur();
    }
}

const supportsOverscrollBehavior =
    'overscroll-behavior-y' in document.body.style;

function shouldLockDocumentScroll(options) {
    if (options.lockScroll != null) {
        return options.lockScroll;
    }

    if (options.size === 'fullscreen') {
        return true;
    }

    if (supportsOverscrollBehavior && (options.size || !browser.touch)) {
        return false;
    }

    if (options.size) {
        return true;
    }

    return browser.touch;
}

function removeBackdrop(dlg) {
    const backdrop = dlg.backdrop;

    if (!backdrop) {
        return;
    }

    dlg.backdrop = null;
    backdrop.dataset.rfLeaving = '';
    settled(backdrop).then(() => tryRemoveElement(backdrop));
}

function centerFocus(elem, horiz, on) {
    import('../../scripts/scrollHelper').then((scrollHelper) => {
        const fn = on ? 'on' : 'off';
        scrollHelper.centerFocus[fn](elem, horiz);
    });
}

export function createDialog(options = {}) {
    // If there's no native dialog support, use a plain div
    // Also not working well in samsung tizen browser, content inside not clickable
    // Just go ahead and always use a plain div because we're seeing issues overlaying absoltutely positioned content over a modal dialog
    const dlg = document.createElement('div');

    // Add an id so we can access the dialog element
    if (options.id) {
        dlg.id = options.id;
    }

    dlg.classList.add('focuscontainer');
    dlg.classList.add('hide');

    if (shouldLockDocumentScroll(options)) {
        dlg.setAttribute('data-lockscroll', 'true');
    }

    if (options.enableHistory !== false) {
        dlg.setAttribute('data-history', 'true');
    }

    dlg.setAttribute('role', 'dialog');
    if (options.modal !== false) dlg.setAttribute('aria-modal', 'true');

    if (options.autoFocus !== false) {
        dlg.setAttribute('data-autofocus', 'true');
    }

    dlg.classList.add('dialog');
    // A reader or a slideshow takes the whole screen: it is no box of the theme.
    if (options.size !== 'fullscreen') dlg.dataset.rfSlot = 'dialog';

    if (options.scrollX) {
        dlg.classList.add('scrollX');
        dlg.classList.add('smoothScrollX');

        if (layoutManager.tv) {
            centerFocus(dlg, true, true);
        }
    } else if (options.scrollY !== false) {
        dlg.classList.add('smoothScrollY');

        if (layoutManager.tv) {
            centerFocus(dlg, false, true);
        }
    }

    if (options.removeOnClose) {
        dlg.setAttribute('data-removeonclose', 'true');
    }

    if (options.size) dlg.classList.add(`dialog-${options.size}`);

    return dlg;
}

export function setOnOpen(val) {
    globalOnOpenCallback = val;
}

export default {
    open: open,
    close: close,
    createDialog: createDialog,
    setOnOpen: setOnOpen
};
