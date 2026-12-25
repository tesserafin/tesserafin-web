import './emby-progressring.scss';
import 'webcomponents.js/webcomponents-lite';
import { getCurrentDateTimeLocale } from '../../lib/globalize';
import { toPercentString } from '../../utils/number.ts';

const EmbyProgressRing = Object.create(HTMLDivElement.prototype);

EmbyProgressRing.createdCallback = function () {
    this.classList.add('progressring');
    this.setAttribute('dir', 'ltr');
    const instance = this;

    this.dataset.rfSlot = 'progress';
    this.dataset.rfProgress = 'ring';

    if (window.MutationObserver) {
        // create an observer instance
        const observer = new MutationObserver(function (mutations) {
            mutations.forEach(function () {
                instance.setProgress(
                    parseFloat(instance.getAttribute('data-progress') || '0')
                );
            });
        });

        // configuration of the observer:
        const config = {
            attributes: true,
            childList: false,
            characterData: false
        };

        // pass in the target node, as well as the observer options
        observer.observe(instance, config);

        instance.observer = observer;
    }

    instance.setProgress(
        parseFloat(instance.getAttribute('data-progress') || '0')
    );
};

EmbyProgressRing.setProgress = function (progress) {
    progress = Math.floor(progress);
    this.style.setProperty('--rf-progress-at', progress / 100);
    this.textContent = toPercentString(
        progress / 100,
        getCurrentDateTimeLocale()
    );
};

EmbyProgressRing.attachedCallback = function () {
    // no-op
};

EmbyProgressRing.detachedCallback = function () {
    const observer = this.observer;

    if (observer) {
        // later, you can stop observing
        observer.disconnect();

        this.observer = null;
    }
};

document.registerElement('emby-progressring', {
    prototype: EmbyProgressRing,
    extends: 'div'
});

export default EmbyProgressRing;
