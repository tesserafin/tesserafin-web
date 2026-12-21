/** A font file imported from script is its bundled URL (webpack `asset/resource`). */
declare module '*.woff2' {
    const url: string;
    export default url;
}
