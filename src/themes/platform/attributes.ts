const kebab = (key: string) =>
    key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

/** `['mediaCard', 'titleLines']` is `media-card-title-lines`. */
export const attributeOf = (path: readonly string[]): string =>
    path.map(kebab).join('-');
