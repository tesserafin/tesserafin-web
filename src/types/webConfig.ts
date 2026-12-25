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
