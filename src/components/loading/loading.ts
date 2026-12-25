import globalize from 'lib/globalize';

import './loading.scss';

/** What says that the page is on its way: `ui/components/Loading/Loading.scss` draws it. */
let loader: HTMLSpanElement | undefined;

export function show() {
    if (!loader) {
        loader = document.createElement('span');
        loader.className = 'rf-page-loading';
        loader.dataset.rfSlot = 'loading';
        loader.setAttribute('role', 'progressbar');
        loader.setAttribute('aria-label', globalize.translate('Loading'));
        document.body.appendChild(loader);
    }
    loader.hidden = false;
}

export function hide() {
    if (loader) loader.hidden = true;
}

const loading = {
    show,
    hide
};

window.Loading = loading;

export default loading;
