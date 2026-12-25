import 'webcomponents.js/webcomponents-lite';
import './emby-radio.scss';

const EmbyRadioPrototype = Object.create(HTMLInputElement.prototype);

function onKeyDown(e) {
    // Don't submit form on enter
    if (e.keyCode === 13) {
        e.preventDefault();

        if (!this.checked) {
            this.checked = true;

            this.dispatchEvent(
                new CustomEvent('change', {
                    bubbles: true
                })
            );
        }

        return false;
    }
}

EmbyRadioPrototype.attachedCallback = function () {
    if (this.getAttribute('data-radio') === 'true') {
        return;
    }

    this.setAttribute('data-radio', 'true');

    this.dataset.rfSlot = 'radio';
    this.parentNode.classList.add('rf-toggle-label');

    this.addEventListener('keydown', onKeyDown);
};

document.registerElement('emby-radio', {
    prototype: EmbyRadioPrototype,
    extends: 'input'
});
