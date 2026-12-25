import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { TabPanel } from './TabPanel';

let host: HTMLElement;
let root: Root;

beforeEach(() => {
    host = document.createElement('div');
    root = createRoot(host);
});
afterEach(() => act(() => root.unmount()));

const show = (tab: string, index: number) => {
    act(() =>
        root.render(
            <TabPanel tab={tab} index={index}>
                {tab}
            </TabPanel>
        )
    );
    return host.querySelector<HTMLElement>('[role="tabpanel"]');
};

describe('TabPanel', () => {
    it('comes with its page, then from the side of its tab', () => {
        expect(show('one', 0)?.dataset.rfWay).toBeUndefined();
        expect(show('three', 2)?.dataset.rfWay).toBe('1');
        expect(show('two', 1)?.dataset.rfWay).toBe('-1');
    });

    it('stays the same part when its tab only moved', () => {
        const panel = show('one', 1);
        expect(show('one', 3)).toBe(panel);
        expect(panel?.dataset.rfWay).toBeUndefined();
        expect(show('two', 2)?.dataset.rfWay).toBe('-1');
    });
});
