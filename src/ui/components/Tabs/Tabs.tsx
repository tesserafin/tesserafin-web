import React, {
    type FC,
    type KeyboardEvent,
    type ReactNode,
    useLayoutEffect,
    useRef,
    useState
} from 'react';

/** One tab entry rendered by {@link Tabs}. */
export interface TabItem {
    /** Stable identifier, also used to derive the DOM `id` of the tab button. */
    id: string;
    label: ReactNode;
    /** `id` of the associated tabpanel element, wired to `aria-controls`. */
    panelId?: string;
    disabled?: boolean;
}

export interface TabsProps {
    items: TabItem[];
    /** Index of the currently selected tab (controlled). */
    value: number;
    onChange: (index: number, item: TabItem) => void;
    className?: string;
    /** Accessible name for the `tablist` when no visible heading already labels it. */
    'aria-label'?: string;
}

const nextEnabledIndex = (
    items: TabItem[],
    from: number,
    direction: 1 | -1
): number => {
    const count = items.length;

    for (let step = 1; step <= count; step++) {
        const candidate = (from + direction * step + count) % count;
        if (!items[candidate]?.disabled) {
            return candidate;
        }
    }

    return from;
};

/**
 * The parts of a page, one of them shown (`role="tablist"`). Arrow keys move the focus without
 * choosing; Enter or Space chooses. Drawn by `Nav.scss`.
 */
export const Tabs: FC<TabsProps> = ({
    items,
    value,
    onChange,
    className,
    'aria-label': ariaLabel
}) => {
    const [focusedIndex, setFocusedIndex] = useState(value);
    const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
    const listRef = useRef<HTMLDivElement>(null);

    // The row scrolls when it has no room for all: the one shown is in the middle of it. Only the row
    // may move, which `scrollIntoView` does not promise.
    useLayoutEffect(() => {
        const list = listRef.current;
        const tab = tabRefs.current[value];
        if (!list || !tab) return;
        const from = list.getBoundingClientRect();
        const to = tab.getBoundingClientRect();
        list.scrollLeft +=
            to.left + to.width / 2 - (from.left + from.width / 2);
    }, [value]);

    const activeIndex = items[focusedIndex]?.disabled ? value : focusedIndex;

    const focusTab = (index: number) => {
        setFocusedIndex(index);
        tabRefs.current[index]?.focus();
    };

    const activate = (index: number) => {
        const item = items[index];
        if (!item || item.disabled) return;
        setFocusedIndex(index);
        onChange(index, item);
    };

    const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
        switch (event.key) {
            case 'ArrowRight':
                event.preventDefault();
                focusTab(nextEnabledIndex(items, activeIndex, 1));
                break;
            case 'ArrowLeft':
                event.preventDefault();
                focusTab(nextEnabledIndex(items, activeIndex, -1));
                break;
            case 'Home':
                event.preventDefault();
                focusTab(nextEnabledIndex(items, -1, 1));
                break;
            case 'End':
                event.preventDefault();
                focusTab(nextEnabledIndex(items, items.length, -1));
                break;
            case 'Enter':
            case ' ':
                event.preventDefault();
                activate(activeIndex);
                break;
            default:
                break;
        }
    };

    return (
        <div
            ref={listRef}
            className={className}
            data-rf-slot='tabs'
            role='tablist'
            aria-label={ariaLabel}
        >
            {items.map((item, index) => {
                const selected = index === value;
                const focusable = index === activeIndex;

                return (
                    <button
                        key={item.id}
                        ref={(el) => {
                            tabRefs.current[index] = el;
                        }}
                        type='button'
                        id={item.id}
                        role='tab'
                        data-rf-slot='tab'
                        data-rf-current={selected ? '' : undefined}
                        aria-selected={selected}
                        aria-controls={item.panelId}
                        disabled={item.disabled}
                        tabIndex={focusable ? 0 : -1}
                        onClick={() => activate(index)}
                        onKeyDown={onKeyDown}
                        onFocus={() => setFocusedIndex(index)}
                    >
                        {item.label}
                    </button>
                );
            })}
        </div>
    );
};

export default Tabs;
