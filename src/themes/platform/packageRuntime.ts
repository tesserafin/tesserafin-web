/**
 * Mounting a validated theme package in a document (RFC-0007 §7.3). Synchronous: nothing waits on
 * the network, because nothing goes to it.
 *
 * - **Images** become object URLs the renderer created, exposed to CSS as `--rf-asset-<role>`
 *   custom properties. The theme never writes a URL: its CSS keeps refusing `url()` and uses
 *   `var(--rf-asset-backdrop)` instead.
 * - **Fonts** are registered with the `FontFace` API straight from their bytes — no URL, no
 *   request — under a name namespaced to the theme (`registeredFamily`). Wherever the theme's
 *   typography tokens or CSS name a declared family, the renderer rewrites it to that name.
 * - **Never on a protected surface.** The custom properties and the rewritten font tokens are
 *   declared under the caller's scope, which for the document carries `:not([data-rf-protected])`.
 *   On sign-in, passkeys, the Studio and the dashboard the asset properties are unset and the
 *   declared family names resolve to nothing, so the token's font stack falls through to the next
 *   family — a theme font can never draw the words of a protected screen.
 *
 * `dispose()` revokes every URL and unregisters every face; a remount always disposes first.
 */

import type { ThemeAssetRole, ThemeManifest } from './contract';
import {
    BOUND_ASSET_ROLES,
    type ThemePackageFiles,
    assetProperty,
    registeredFamily,
    rewriteFontStack
} from './themePackage';

export { rewriteFontStack };

export interface MountedPackage {
    /** Declarations to insert, already wrapped in the caller's scope. Empty when there are none. */
    css: string;
    /** Declared family → registered family, for the Web source compiler. */
    families: ReadonlyMap<string, string>;
    dispose(): void;
}

export const EMPTY_PACKAGE: MountedPackage = {
    css: '',
    families: new Map(),
    dispose: () => undefined
};

/**
 * Mounts a package, synchronously: object URLs are created at once, and a `FontFace` built from
 * bytes is added to the document immediately and parsed in the background. A face that fails to
 * parse removes itself, and its stack falls through to the next family.
 *
 * @param fontTokens The theme's projected font-family custom properties, e.g.
 *   `{ '--rf-typography-font-family-base': '"Newsreader", serif' }`; those naming a declared
 *   family are redeclared under the scope with the registered name.
 */
export function mountPackage(
    themeId: string,
    manifest: ThemeManifest,
    files: ThemePackageFiles | undefined,
    scope: string,
    fontTokens: Readonly<Record<string, string>> = {},
    doc: Document = document
): MountedPackage {
    if (!files || Object.keys(files).length === 0) return EMPTY_PACKAGE;
    const urls: string[] = [];
    const faces: FontFace[] = [];
    const declarations: string[] = [];

    for (const [role, path] of Object.entries(manifest.assets ?? {})) {
        const file = path ? files[path] : undefined;
        if (!file || !file.mime.startsWith('image/')) continue;
        if (!BOUND_ASSET_ROLES.includes(role as ThemeAssetRole)) continue;
        const url = URL.createObjectURL(
            new Blob([file.bytes.slice()], { type: file.mime })
        );
        urls.push(url);
        declarations.push(
            `${assetProperty(role as ThemeAssetRole)}: url("${url}")`
        );
    }

    const families = familiesOf(themeId, manifest, files);
    const fontSet = doc.fonts as FontFaceSet | undefined;
    if (typeof FontFace !== 'undefined' && fontSet) {
        for (const font of manifest.fonts ?? []) {
            const file = files[font.file];
            if (file?.mime !== 'font/woff2') continue;
            try {
                // A copy, so the face never shares a buffer with the draft history.
                const face = new FontFace(
                    registeredFamily(themeId, font.family),
                    file.bytes.slice().buffer,
                    {
                        weight: String(font.weight ?? 400),
                        style: font.style ?? 'normal',
                        ...(font.unicodeRange
                            ? { unicodeRange: font.unicodeRange }
                            : {}),
                        display: 'swap'
                    }
                );
                fontSet.add(face);
                faces.push(face);
                face.loaded.catch(() => fontSet.delete(face));
            } catch {
                // Refused by the constructor: skipped, the stack falls through.
            }
        }
    }

    for (const [property, stack] of Object.entries(fontTokens)) {
        const rewritten = rewriteFontStack(stack, families);
        if (rewritten !== stack) declarations.push(`${property}: ${rewritten}`);
    }

    return {
        css:
            declarations.length > 0
                ? `${scope} {\n${declarations.map((d) => `    ${d};\n`).join('')}}\n`
                : '',
        families,
        dispose: () => {
            for (const url of urls) URL.revokeObjectURL(url);
            for (const face of faces) fontSet?.delete(face);
        }
    };
}

/** Declared family → registered family, for every declared font whose WOFF2 is in the package. */
export function familiesOf(
    themeId: string,
    manifest: ThemeManifest,
    files: ThemePackageFiles | undefined
): ReadonlyMap<string, string> {
    const families = new Map<string, string>();
    for (const font of manifest.fonts ?? []) {
        if (files?.[font.file]?.mime === 'font/woff2') {
            families.set(font.family, registeredFamily(themeId, font.family));
        }
    }
    return families;
}

/** The font-family custom properties among a projection, for {@link mountPackage}. */
export function fontTokensOf(
    properties: Readonly<Record<string, string>>
): Record<string, string> {
    return Object.fromEntries(
        Object.entries(properties).filter(([name]) =>
            name.includes('font-family')
        )
    );
}
