import dialogHelper from '../dialogHelper/dialogHelper';
import layoutManager from '../layoutManager';
import { moveInMenu } from '../menuKeys';
import { getKeyName } from '../../scripts/keyboardNavigation';
import './actionSheet.scss';
import '../../styles/scrollstyles.scss';

/** An entry of the menu. An `<option>` is one too. */
export interface MenuEntry {
    id?: string | null;
    value?: string;
    name?: string | null;
    textContent?: string | null;
    secondaryText?: string | null;
    /** Said at the end of the line. */
    asideText?: string | null;
    icon?: string | null;
    selected?: boolean;
    /** A line between two groups, and no entry. */
    divider?: boolean;
}

interface Options {
    items: ArrayLike<MenuEntry>;
    title?: string | null;
    /** What it opens from. Without it, it stands in the middle. */
    positionTo?: Element | null;
    callback?: (id: string) => void;
    /** Answer during the click, for what a browser allows only then. */
    resolveOnClick?: boolean | (string | null)[];
}

const MARGIN = 10;

/** Over the middle of what it opens from, and within the window. */
function placeOver(menu: HTMLElement, opener: Element) {
    const { left, top, width, height } = opener.getBoundingClientRect();
    const within = (at: number, size: number, room: number) =>
        Math.max(MARGIN, Math.min(at - size / 2, room - size - MARGIN));

    menu.style.position = 'fixed';
    menu.style.left = `${within(left + width / 2, menu.offsetWidth, window.innerWidth)}px`;
    menu.style.top = `${within(top + height / 2, menu.offsetHeight, window.innerHeight)}px`;
}

function element(tag: string, className: string, text?: string | null) {
    const node = document.createElement(tag);
    node.className = className;
    if (text) node.textContent = text;
    return node;
}

function icon(name: string) {
    const node = element('span', `material-icons ${name}`);
    node.setAttribute('aria-hidden', 'true');
    return node;
}

function entry(item: MenuEntry, withIcons: boolean, isChoice: boolean) {
    const button = element('button', 'actionSheetMenuItem');
    button.setAttribute('type', 'button');
    button.setAttribute('data-id', String(item.id || item.value));
    button.setAttribute('data-rf-slot', 'menu-item');
    button.setAttribute('role', isChoice ? 'menuitemradio' : 'menuitem');
    if (isChoice)
        button.setAttribute('aria-checked', String(Boolean(item.selected)));
    if (item.selected) button.setAttribute('autofocus', 'true');

    // One icon indents them all.
    if (withIcons)
        button.append(icon(item.icon || (item.selected ? 'check' : '')));

    const text = element(
        'span',
        'actionSheetItemText',
        item.name || item.textContent
    );
    if (item.secondaryText)
        text.append(
            element('small', 'actionSheetItemSecondary', item.secondaryText)
        );
    button.append(text);

    if (item.asideText)
        button.append(
            element('span', 'actionSheetItemAsideText', item.asideText)
        );
    return button;
}

/** Opens a menu and answers with the id of the chosen entry; rejects when none is. */
export function show({
    items,
    title,
    positionTo,
    callback,
    resolveOnClick
}: Options): Promise<string> {
    const menu: HTMLElement = dialogHelper.createDialog({
        removeOnClose: true,
        scrollY: false,
        modal: false
    });
    menu.classList.add('actionSheet');
    menu.dataset.rfSlot = 'menu';
    menu.setAttribute('role', 'menu');

    const entries = Array.from(items);
    const isChoice = entries.some((item) => item.selected);
    const withIcons = isChoice || entries.some((item) => item.icon);
    const list = element('div', 'actionSheetScroller scrollY');
    if (layoutManager.tv)
        list.classList.add(
            'smoothScrollY',
            'hiddenScrollY',
            'focuscontainer-x',
            'focuscontainer-y'
        );
    for (const item of entries)
        list.append(
            item.divider
                ? element('hr', 'actionsheetDivider')
                : entry(item, withIcons, isChoice)
        );
    if (title) menu.append(element('h2', 'actionSheetTitle', title));
    menu.append(list);

    return new Promise((resolve, reject) => {
        let chosen: string | null = null;

        list.addEventListener('click', ({ target }) => {
            const button = (target as Element).closest('.actionSheetMenuItem');
            if (!button) return;
            chosen = button.getAttribute('data-id');
            if (
                Array.isArray(resolveOnClick)
                    ? resolveOnClick.includes(chosen)
                    : resolveOnClick
            )
                resolve(chosen as string);
            dialogHelper.close(menu);
        });

        menu.addEventListener('keydown', (event) => {
            if (!moveInMenu(getKeyName(event), menu)) return;
            event.preventDefault();
            event.stopPropagation();
        });

        menu.addEventListener('close', () => {
            if (chosen === null) {
                reject(new Error('ActionSheet closed without resolving'));
                return;
            }
            callback?.(chosen);
            resolve(chosen);
        });

        void dialogHelper.open(menu);
        if (positionTo && !layoutManager.tv) placeOver(menu, positionTo);
    });
}

export default { show };
