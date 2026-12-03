export interface Theme {
    name: string;
    default?: boolean;
    id: string;
    color: string;
    /**
     * Mirrors `themes/registry.ts`'s `ThemeRegistryEntry.experimental`: the theme is selectable
     * like any other, and pickers must additionally mark it as experimental/new. Presentation
     * only — it never affects which themes are offered or which one is the default.
     */
    experimental?: boolean;
}

export interface MenuLink {
    name: string;
    icon?: string;
    url: string;
}

export interface WebConfig {
    includeCorsCredentials?: boolean;
    multiserver?: boolean;
    menuLinks?: MenuLink[];
    servers?: string[];
    plugins?: string[];
}
