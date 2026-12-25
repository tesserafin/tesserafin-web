import './emby-checkbox.scss';
import 'webcomponents.js/webcomponents-lite';

const EmbyCheckboxPrototype = Object.create(HTMLInputElement.prototype);

function onKeyDown(e) {
    // Don't submit form on enter
    if (e.keyCode === 13) {
        e.preventDefault();

        this.checked = !this.checked;

        this.dispatchEvent(
            new CustomEvent('change', {
                bubbles: true
            })
        );

        return false;
    }
}

EmbyCheckboxPrototype.attachedCallback = function () {
    if (this.getAttribute('data-embycheckbox') === 'true') {
        return;
    }

    this.setAttribute('data-embycheckbox', 'true');

    this.dataset.rfSlot = 'checkbox';
    this.parentNode.classList.add('rf-toggle-label');

    this.addEventListener('keydown', onKeyDown);
};

EmbyCheckboxPrototype.detachedCallback = function () {
    this.removeEventListener('keydown', onKeyDown);
};

document.registerElement('emby-checkbox', {
    prototype: EmbyCheckboxPrototype,
    extends: 'input'
});
