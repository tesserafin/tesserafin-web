import { useLayoutEffect, useRef, useState } from 'react';

/**
 * How many children of a row that wraps are on its first line, whatever the window, the font or the
 * language: the browser lays them out, and this reads where they went. The row is then as wide as
 * those, so that what follows it stands beside them.
 */
export function useFirstLine(length: number) {
    const ref = useRef<HTMLDivElement>(null);
    const [count, setCount] = useState(length);

    useLayoutEffect(() => {
        const row = ref.current;
        if (!row) return;
        const items = [...row.children] as HTMLElement[];
        const measure = () => {
            row.style.maxWidth = '';
            const wrapped = items.findIndex(
                ({ offsetTop }) => offsetTop > items[0].offsetTop
            );
            const next = wrapped < 0 ? length : wrapped;
            if (next < length) {
                const first = items[0].getBoundingClientRect();
                const last = items[next - 1].getBoundingClientRect();
                const width =
                    Math.max(first.right, last.right) -
                    Math.min(first.left, last.left);
                row.style.maxWidth = `${Math.ceil(width)}px`;
            }
            setCount(next);
        };
        measure();
        // The room for the row is what its neighbours, and those of its box, leave.
        const box = row.parentElement;
        const around = box?.parentElement;
        const observer = new ResizeObserver(measure);
        for (const element of [
            ...items,
            ...(box?.children ?? []),
            ...(around?.children ?? []),
            ...(around ? [around] : [])
        ])
            if (element !== row) observer.observe(element);
        return () => observer.disconnect();
    }, [length]);

    return { ref, count };
}
