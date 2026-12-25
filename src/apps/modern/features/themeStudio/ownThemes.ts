/** People's own themes, compiled for the page. Only loaded for someone who has one. */

import type { ShownTheme, ThemeMode } from 'themes/platform/contract';
import {
    familiesOf,
    fontTokensOf,
    mountPackage
} from 'themes/platform/packageRuntime';
import { tokenCss } from 'themes/platform/themeCss';
import { compileWebSource, themeScope } from 'themes/platform/webSource';
import { toCustomProperties } from 'ui/tokens/projectTokens';

import { readStudio } from './accountStudio';
import type { ThemeDraft } from './draftFormat';
import { attachAppliedFiles, loadAppliedDraft } from './draftStorage';

/** Apart from the official themes, whatever name a file was imported under. */
const ownId = (id: string) => `own.${id}`;

/** A theme as the official ones are built, with its images and fonts given to the browser. */
export function compileTheme(draft: ThemeDraft, mode: ThemeMode): ShownTheme {
    const { manifest, tokens, files } = draft;
    const id = ownId(manifest.id);
    const scope = themeScope(id);
    const source = compileWebSource(manifest.web?.css ?? '', scope, {
        families: familiesOf(manifest.id, manifest, files)
    });
    const properties = toCustomProperties(tokens, mode);
    const { css, dispose } = mountPackage(
        manifest.id,
        manifest,
        files,
        scope,
        fontTokensOf(properties)
    );
    return {
        id,
        mode,
        background: properties['--rf-color-background'],
        presentation: manifest.presentation,
        text: manifest.text?.slots,
        css: [
            tokenCss({ ...manifest, id }, tokens),
            // Refused CSS is not shown. A draft was checked before it was applied or published.
            source.ok ? source.css : ''
        ].join('\n'),
        packageCss: css,
        release: dispose
    };
}

/** A published theme, compiled anew: whoever asked releases it. */
export function readTheme(raw: string): ShownTheme | undefined {
    const studio = readStudio(raw);
    return studio ? compileTheme(studio.draft, studio.mode) : undefined;
}

/** The theme on the page, by what it was made from: the same source is not compiled twice. */
let current: { source: string; theme: ShownTheme } | undefined;

async function compiledOnce(
    source: string,
    compile: () => ShownTheme | undefined | Promise<ShownTheme | undefined>
): Promise<ShownTheme | undefined> {
    if (current?.source === source) return current.theme;
    const theme = await compile();
    if (!theme) return undefined;
    const kept = {
        source,
        theme: {
            ...theme,
            release: () => {
                if (current === kept) current = undefined;
                theme.release?.();
            }
        }
    };
    current = kept;
    return kept.theme;
}

/** The draft applied on this device, if there is still one. */
export async function appliedTheme(): Promise<ShownTheme | undefined> {
    const raw = loadAppliedDraft();
    if (!raw) return undefined;
    return compiledOnce(raw, async () => {
        const applied = readStudio(raw, { deferFiles: true });
        return applied
            ? compileTheme(
                  await attachAppliedFiles(applied.draft),
                  applied.mode
              )
            : undefined;
    });
}

/** The theme an account published. Checked again: it comes from the server. */
export const accountTheme = (raw: string): Promise<ShownTheme | undefined> =>
    compiledOnce(raw, () => readTheme(raw));
