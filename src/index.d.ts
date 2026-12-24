declare module '*.png' {
    const value: any;
    export = value;
}

declare module '*.svg' {
    const url: string;
    export default url;
}

declare module '*.scss' {
    // style imports are handled by the bundler
    const value: string;
    export default value;
}

declare module '*.css' {
    // style imports are handled by the bundler
    const value: string;
    export default value;
}

/** The text of a stylesheet, for the Theme Studio to edit. */
declare module '*.css?raw' {
    const css: string;
    export default css;
}

// Side-effect only CSS package (no type declarations, resolved by the bundler).
declare module 'material-design-icons-iconfont';
