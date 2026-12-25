import './emby-input.scss';
import 'webcomponents.js/webcomponents-lite';

const EmbyInputPrototype = Object.create(HTMLInputElement.prototype);

let inputId = 0;

EmbyInputPrototype.createdCallback = function () {
    if (!this.id) {
        this.id = 'embyinput' + inputId;
        inputId++;
    }

    if (this.classList.contains('emby-input')) {
        return;
    }

    this.classList.add('emby-input');
    this.dataset.rfSlot = 'field';

    const label = this.ownerDocument.createElement('label');
    label.innerText = this.getAttribute('label') || '';
    label.classList.add('inputLabel');
    label.dataset.rfSlot = 'field-label';
    label.htmlFor = this.id;
    this.parentNode.insertBefore(label, this);
    this.labelElement = label;
};

EmbyInputPrototype.attachedCallback = function () {
    this.labelElement.htmlFor = this.id;
};

EmbyInputPrototype.label = function (text) {
    this.labelElement.innerText = text;
};

document.registerElement('emby-input', {
    prototype: EmbyInputPrototype,
    extends: 'input'
});
