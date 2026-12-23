import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

/** Where a spec leaves the screenshots it takes for people to look at. */
export function capturePath(folder: string, name: string): string {
    const path = resolve(
        process.env.TESSERAFIN_E2E_CAPTURE_DIR ??
            resolve(process.cwd(), 'test-results', folder),
        name
    );
    mkdirSync(dirname(path), { recursive: true });
    return path;
}
