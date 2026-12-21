/**
 * Theme packages (RFC-0007 §7.3): a manifest plus the files it names.
 *
 * A theme names files by package-relative path — in `assets` (a role per image) and in `fonts` (a
 * WOFF2 per family, weight and style). This module is the boundary those files cross. It is pure:
 * it never reads a file, creates a URL or touches the DOM, so the importer, the Studio and the
 * renderer all check a package the same way.
 *
 * ## What a package may hold
 *
 * - **Raster images and WOFF2 fonts only**, identified by their bytes, never by a name or a declared
 *   type: PNG, JPEG, WebP and AVIF signatures, and the `wOF2` signature. SVG is refused because it
 *   is a document, not an image — scripts, external references and styles travel inside it — and
 *   no sanitising boundary exists for it yet.
 * - **Only files the manifest names.** An unreferenced file is refused rather than kept, so a
 *   package carries nothing the theme does not visibly use.
 * - **Bounded**: {@link PACKAGE_LIMITS}.
 *
 * What a renderer does with a validated package — object URLs for images, `FontFace` for fonts,
 * neither ever reachable from a protected surface — lives in `packageRuntime.ts`.
 */

import type { ThemeAssetRole, ThemeFont, ThemeManifest } from './contract';

export type PackageMime =
    | 'image/png'
    | 'image/jpeg'
    | 'image/webp'
    | 'image/avif'
    | 'font/woff2';

export interface ThemePackageFile {
    /** Package-relative path, as the manifest names it. */
    path: string;
    /** Sniffed from the bytes. Never taken from a file name or a declared type. */
    mime: PackageMime;
    bytes: Uint8Array;
}

/** Files keyed by package-relative path. */
export type ThemePackageFiles = Readonly<Record<string, ThemePackageFile>>;

export const PACKAGE_LIMITS = {
    imageBytes: 1024 * 1024,
    fontBytes: 512 * 1024,
    totalBytes: 4 * 1024 * 1024,
    files: 24,
    fonts: 16
} as const;

/** The same pattern as the schema's `assetPath`: no scheme, no `//`, no traversal. */
const PACKAGE_PATH =
    /^[A-Za-z0-9_-]+(\.[A-Za-z0-9_-]+)*(\/[A-Za-z0-9_-]+(\.[A-Za-z0-9_-]+)*)*$/;

/** Roles the Web renderer binds. `favicon` changes browser chrome and `loginBackdrop` lives on a protected surface. */
export const BOUND_ASSET_ROLES: readonly ThemeAssetRole[] = [
    'logo',
    'wordmark',
    'monogram',
    'backdrop',
    'placeholderPoster',
    'placeholderBackdrop'
];

export interface PackageIssue {
    path: string;
    message: string;
}

const startsWith = (
    bytes: Uint8Array,
    signature: readonly number[],
    offset = 0
) =>
    bytes.length >= offset + signature.length &&
    signature.every((byte, index) => bytes[offset + index] === byte);

const ascii = (text: string) => [...text].map((ch) => ch.charCodeAt(0));

/** Identifies a file by its signature, or `null` when it is none of the accepted kinds. */
export function sniffMime(bytes: Uint8Array): PackageMime | null {
    if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
        return 'image/png';
    if (startsWith(bytes, [0xff, 0xd8, 0xff])) return 'image/jpeg';
    if (startsWith(bytes, ascii('RIFF')) && startsWith(bytes, ascii('WEBP'), 8))
        return 'image/webp';
    if (
        startsWith(bytes, ascii('ftypavif'), 4) ||
        startsWith(bytes, ascii('ftypavis'), 4)
    ) {
        return 'image/avif';
    }
    if (startsWith(bytes, ascii('wOF2'))) return 'font/woff2';
    return null;
}

/** The extension a package path gets for a kind of file. */
export const EXTENSION: Readonly<Record<PackageMime, string>> = {
    'image/png': 'png',
    'image/jpeg': 'jpg',
    'image/webp': 'webp',
    'image/avif': 'avif',
    'font/woff2': 'woff2'
};

/** Builds a package file from untrusted bytes: sniffed, sized and named, or an issue. */
export function toPackageFile(
    path: string,
    bytes: Uint8Array
): ThemePackageFile | PackageIssue {
    if (!PACKAGE_PATH.test(path)) {
        return { path, message: `"${path}" is not a package path.` };
    }
    const mime = sniffMime(bytes);
    if (!mime) {
        return {
            path,
            message:
                'This file is not a PNG, JPEG, WebP or AVIF image, nor a WOFF2 font. SVG is not accepted.'
        };
    }
    const limit =
        mime === 'font/woff2'
            ? PACKAGE_LIMITS.fontBytes
            : PACKAGE_LIMITS.imageBytes;
    if (bytes.length > limit) {
        return {
            path,
            message: `This file is ${formatSize(bytes.length)}; the limit for ${mime === 'font/woff2' ? 'a font' : 'an image'} is ${formatSize(limit)}.`
        };
    }
    return { path, mime, bytes };
}

const isImage = (mime: PackageMime) => mime.startsWith('image/');

/**
 * Checks a package against its manifest: every named file present and of the right kind, nothing
 * unnamed, within limits. Re-sniffs every file, so a file whose declared type was tampered with in
 * storage is caught here too.
 */
export function validatePackage(
    manifest: ThemeManifest,
    files: ThemePackageFiles = {}
): PackageIssue[] {
    const issues: PackageIssue[] = [];
    const named = new Map<string, 'image' | 'font'>();
    for (const [role, path] of Object.entries(manifest.assets ?? {})) {
        if (path) named.set(path, 'image');
        if (path && !BOUND_ASSET_ROLES.includes(role as ThemeAssetRole)) {
            issues.push({
                path: `$.assets.${role}`,
                message:
                    role === 'loginBackdrop'
                        ? 'The sign-in page is a protected surface: themes cannot place an image on it.'
                        : `The ${role} role is not used by the Web renderer.`
            });
        }
    }
    const fonts = manifest.fonts ?? [];
    if (fonts.length > PACKAGE_LIMITS.fonts) {
        issues.push({
            path: '$.fonts',
            message: `A theme may declare ${PACKAGE_LIMITS.fonts} fonts at most.`
        });
    }
    const faces = new Set<string>();
    fonts.forEach((font, index) => {
        const face = `${font.family}|${font.weight ?? 400}|${font.style ?? 'normal'}|${font.unicodeRange ?? ''}`;
        if (faces.has(face)) {
            issues.push({
                path: `$.fonts[${index}]`,
                message: `${describeFont(font)} is declared twice.`
            });
        }
        faces.add(face);
        if (named.get(font.file) === 'image') {
            issues.push({
                path: `$.fonts[${index}].file`,
                message: `"${font.file}" is also used as an image.`
            });
        }
        named.set(font.file, 'font');
    });

    const entries = Object.entries(files);
    if (entries.length > PACKAGE_LIMITS.files) {
        issues.push({
            path: '$files',
            message: `A package may hold ${PACKAGE_LIMITS.files} files at most.`
        });
    }
    let total = 0;
    for (const [key, file] of entries) {
        total += file.bytes.length;
        const checked = toPackageFile(key, file.bytes);
        if ('message' in checked) {
            issues.push({ path: `$files.${key}`, message: checked.message });
            continue;
        }
        const use = named.get(key);
        if (!use) {
            issues.push({
                path: `$files.${key}`,
                message: `"${key}" is not used by the theme. Remove it, or give it a role.`
            });
        } else if ((use === 'image') !== isImage(checked.mime)) {
            issues.push({
                path: `$files.${key}`,
                message:
                    use === 'image'
                        ? `"${key}" is used as an image but is a font.`
                        : `"${key}" is used as a font but is not a WOFF2 file.`
            });
        }
    }
    if (total > PACKAGE_LIMITS.totalBytes) {
        issues.push({
            path: '$files',
            message: `The package is ${formatSize(total)}; the limit is ${formatSize(PACKAGE_LIMITS.totalBytes)}.`
        });
    }
    for (const path of named.keys()) {
        if (!files[path])
            issues.push({
                path: `$files.${path}`,
                message: `The theme names "${path}", which is not in the package.`
            });
    }
    return issues;
}

export function describeFont(font: ThemeFont): string {
    return `${font.family} ${font.weight ?? 400}${font.style === 'italic' ? ' italic' : ''}`;
}

function formatSize(bytes: number): string {
    return bytes >= 1024 * 1024
        ? `${(bytes / (1024 * 1024)).toFixed(1)} MB`
        : `${Math.ceil(bytes / 1024)} KB`;
}

/** The CSS custom property a bound role is exposed as: `placeholderPoster` → `--rf-asset-placeholder-poster`. */
export function assetProperty(role: ThemeAssetRole): string {
    return `--rf-asset-${role.replace(/[A-Z]/g, (ch) => `-${ch.toLowerCase()}`)}`;
}

/**
 * The name a theme font is registered under. Namespaced by theme, so a theme can neither replace a
 * font the app uses nor be reached under its own family name where its fonts must not apply: on a
 * protected surface the declared name resolves to nothing and the stack falls through.
 */
export function registeredFamily(themeId: string, family: string): string {
    const slug = (text: string) =>
        text.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    return `rft-${slug(themeId)}-${slug(family)}`;
}

/** Base64 for export, without spreading large arrays onto the call stack. */
export function encodeBase64(bytes: Uint8Array): string {
    let binary = '';
    for (let i = 0; i < bytes.length; i += 0x8000) {
        binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    }
    return btoa(binary);
}

export function decodeBase64(text: string): Uint8Array | null {
    if (!/^[A-Za-z0-9+/]*={0,2}$/.test(text)) return null;
    try {
        const binary = atob(text);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
        return bytes;
    } catch {
        return null;
    }
}

/**
 * Rewrites a font stack so declared families point at their registered names. Only whole entries
 * match, quoted or not; everything else is kept as written.
 */
export function rewriteFontStack(
    stack: string,
    families: ReadonlyMap<string, string>
): string {
    if (families.size === 0) return stack;
    return stack
        .split(',')
        .map((entry) => {
            const name = entry.trim().replace(/^(["'])(.*)\1$/, '$2');
            const registered = families.get(name);
            return registered ? `"${registered}"` : entry.trim();
        })
        .join(', ');
}
