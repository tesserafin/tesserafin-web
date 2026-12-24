import type { Page } from '@playwright/test';

import { quiet } from '../../support/quiet';
import { SERVER_ID } from '../../support/server';

export const PAGE = '.rf-item-details';

/** Opens the page of an item and waits until it has everything. A series timer has its own `key`. */
export async function openItem(
    page: Page,
    id: string,
    key = 'id'
): Promise<void> {
    await page.goto(`/#/details?${key}=${id}&serverId=${SERVER_ID}`);
    await page.waitForSelector(
        `${PAGE} [data-detail-section="nameContainer"] h1`,
        { timeout: 30_000 }
    );
    await quiet(page);
}
