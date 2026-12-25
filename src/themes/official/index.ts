/* Generated from tesserafin-design/themes by `npm run generate:tokens`: do not edit. */

import './official.classic.css';
import './official.edition.css';
import './official.cinema.css';
import './official.vibrant.css';
import './official.glass.css';

import type { ThemeSummary } from '../platform/contract';

const THEMES: readonly ThemeSummary[] = [
    {
        "id": "official.classic",
        "name": "Tesserafin Classic",
        "modes": [
            "dark",
            "light"
        ],
        "presentation": {
            "surface": {
                "variant": "opaque",
                "border": "none",
                "elevation": "level1"
            },
            "button": {
                "shape": "rounded",
                "main": "solid",
                "second": "tonal",
                "hover": "lift",
                "press": "shrink"
            },
            "field": {
                "style": "framed",
                "shape": "rounded",
                "label": "above"
            },
            "toggle": {
                "settings": "boxes",
                "shape": "rounded",
                "mark": "check",
                "switch": "round"
            },
            "slider": {
                "track": "medium",
                "ends": "round",
                "thumb": "round",
                "fill": "solid"
            },
            "overlay": {
                "material": "solid",
                "shape": "rounded",
                "edge": "none",
                "depth": "raised",
                "veil": "dim",
                "dialog": "center",
                "phone": "sheet",
                "enter": "grow",
                "items": "rounded"
            },
            "message": {
                "place": "corner",
                "style": "inverse",
                "tooltip": "inverse"
            },
            "mediaCard": {
                "imageAspect": "poster",
                "titlePlacement": "below",
                "hoverEffect": "lift",
                "progressStyle": "bar"
            },
            "navigation": {
                "shell": "sidebar",
                "labels": "always",
                "position": "start"
            },
            "page": {
                "home": {
                    "sections": [
                        "libraries",
                        "continueWatching",
                        "nextUp",
                        "latestMedia"
                    ],
                    "shelfDensity": "compact"
                },
                "library": {
                    "layout": "grid",
                    "cardAspect": "poster",
                    "filters": "inline"
                },
                "itemDetails": {
                    "hero": "backdrop",
                    "facts": "table",
                    "controls": "form",
                    "people": "cards",
                    "sections": [
                        "overview",
                        "mediaInfo",
                        "nextUp",
                        "episodes",
                        "lyrics",
                        "moreFrom",
                        "cast",
                        "schedule",
                        "extras",
                        "chapters",
                        "related"
                    ]
                }
            }
        }
    },
    {
        "id": "official.edition",
        "name": "Tesserafin Édition",
        "modes": [
            "dark",
            "light"
        ],
        "presentation": {
            "surface": {
                "variant": "opaque",
                "border": "hairline",
                "elevation": "level0"
            },
            "button": {
                "shape": "square",
                "main": "solid",
                "second": "outline",
                "family": "serif",
                "press": "none"
            },
            "iconButton": {
                "shape": "square",
                "fill": "none"
            },
            "field": {
                "style": "underlined",
                "shape": "square",
                "label": "above"
            },
            "toggle": {
                "settings": "boxes",
                "shape": "square",
                "mark": "cross",
                "switch": "square"
            },
            "slider": {
                "track": "thin",
                "ends": "square",
                "thumb": "square",
                "fill": "solid"
            },
            "overlay": {
                "material": "solid",
                "shape": "square",
                "edge": "hairline",
                "depth": "flat",
                "veil": "dim",
                "dialog": "side",
                "phone": "sheet",
                "enter": "unfold",
                "items": "ruled"
            },
            "message": {
                "place": "bottom",
                "style": "overlay",
                "tooltip": "inverse"
            },
            "mediaCard": {
                "imageAspect": "backdrop",
                "titlePlacement": "below",
                "hoverEffect": "none",
                "progressStyle": "bar"
            },
            "navigation": {
                "shell": "rail",
                "labels": "active",
                "position": "start"
            },
            "page": {
                "home": {
                    "sections": [
                        "hero",
                        "continueWatching",
                        "latestMedia",
                        "nextUp",
                        "libraries"
                    ],
                    "shelfDensity": "spacious",
                    "shelves": {
                        "continueWatching": {
                            "layout": "list"
                        },
                        "nextUp": {
                            "layout": "list"
                        },
                        "latestMedia": {
                            "layout": "mosaic"
                        },
                        "libraries": {
                            "layout": "grid"
                        }
                    }
                },
                "library": {
                    "layout": "grid",
                    "cardAspect": "backdrop",
                    "filters": "inline"
                },
                "itemDetails": {
                    "hero": "poster",
                    "facts": "inline",
                    "controls": "form",
                    "people": "cards",
                    "sections": [
                        "overview",
                        "mediaInfo",
                        "nextUp",
                        "episodes",
                        "lyrics",
                        "moreFrom",
                        "cast",
                        "schedule",
                        "extras",
                        "chapters",
                        "related"
                    ]
                }
            },
            "header": {
                "anchor": "sticky",
                "search": "field",
                "brand": {
                    "show": "name",
                    "label": "product"
                },
                "density": "comfortable",
                "material": {
                    "rest": "surface",
                    "scrolled": "surface"
                },
                "separator": "hairline"
            },
            "grid": {
                "library": "large",
                "episodes": "large"
            },
            "sectionTitle": {
                "family": "serif",
                "size": "large",
                "weight": "medium",
                "spacing": "loose"
            }
        }
    },
    {
        "id": "official.cinema",
        "name": "Cinéma",
        "modes": [
            "dark"
        ],
        "presentation": {
            "surface": {
                "variant": "opaque",
                "border": "none",
                "elevation": "level0"
            },
            "control": {
                "size": "large"
            },
            "button": {
                "shape": "ticket",
                "main": "solid",
                "second": "outline",
                "letters": "capitals",
                "hover": "glow",
                "press": "sink"
            },
            "iconButton": {
                "shape": "pill",
                "fill": "outline"
            },
            "field": {
                "style": "outlined",
                "shape": "square",
                "label": "above"
            },
            "toggle": {
                "settings": "boxes",
                "shape": "cut",
                "mark": "check",
                "switch": "thin"
            },
            "slider": {
                "track": "medium",
                "ends": "square",
                "thumb": "bar",
                "fill": "notches"
            },
            "overlay": {
                "material": "solid",
                "shape": "ticket",
                "edge": "hairline",
                "depth": "raised",
                "veil": "dark",
                "dialog": "center",
                "phone": "sheet",
                "enter": "fade",
                "items": "plain"
            },
            "message": {
                "place": "bottom",
                "style": "overlay",
                "tooltip": "overlay"
            },
            "mediaCard": {
                "imageAspect": "backdrop",
                "titlePlacement": "overlay",
                "hoverEffect": "zoom",
                "progressStyle": "bar",
                "corners": "none"
            },
            "navigation": {
                "shell": "topbar",
                "labels": "always",
                "position": "start"
            },
            "page": {
                "home": {
                    "sections": [
                        "hero",
                        "continueWatching",
                        "nextUp",
                        "latestMedia",
                        "libraries"
                    ],
                    "shelfDensity": "comfortable",
                    "shelves": {
                        "continueWatching": {
                            "shape": "ticket"
                        },
                        "nextUp": {
                            "shape": "ticket"
                        },
                        "latestMedia": {
                            "layout": "grid"
                        }
                    }
                },
                "library": {
                    "layout": "shelf",
                    "cardAspect": "backdrop",
                    "filters": "drawer"
                },
                "itemDetails": {
                    "hero": "immersive",
                    "facts": "inline",
                    "controls": "pill",
                    "people": "cards",
                    "sections": [
                        "overview",
                        "mediaInfo",
                        "nextUp",
                        "episodes",
                        "lyrics",
                        "moreFrom",
                        "cast",
                        "schedule",
                        "extras",
                        "chapters",
                        "related"
                    ]
                }
            },
            "header": {
                "anchor": "fixed",
                "search": "field",
                "brand": {
                    "show": "markAndName",
                    "label": "product"
                },
                "density": "spacious",
                "material": {
                    "rest": "transparent",
                    "scrolled": "surface"
                },
                "separator": "none",
                "overlap": "hero",
                "nav": {
                    "style": "plain"
                }
            },
            "grid": {
                "library": "medium",
                "episodes": "large"
            },
            "sectionTitle": {
                "family": "sans",
                "size": "large",
                "weight": "bold",
                "spacing": "normal",
                "align": "center",
                "case": "uppercase"
            }
        }
    },
    {
        "id": "official.vibrant",
        "name": "Vibrant",
        "modes": [
            "light"
        ],
        "presentation": {
            "surface": {
                "variant": "opaque",
                "border": "none",
                "elevation": "level0"
            },
            "control": {
                "size": "large"
            },
            "button": {
                "shape": "pill",
                "main": "solid",
                "second": "tonal",
                "edge": "thick",
                "depth": "hard",
                "letters": "bold",
                "hover": "lift",
                "press": "sink"
            },
            "iconButton": {
                "shape": "soft",
                "fill": "tonal"
            },
            "field": {
                "style": "filled",
                "shape": "soft",
                "label": "above"
            },
            "toggle": {
                "settings": "boxes",
                "shape": "soft",
                "mark": "check",
                "switch": "round"
            },
            "slider": {
                "track": "thick",
                "ends": "round",
                "thumb": "round",
                "fill": "stripes"
            },
            "overlay": {
                "material": "solid",
                "shape": "soft",
                "edge": "thick",
                "depth": "hard",
                "veil": "tint",
                "dialog": "center",
                "phone": "sheet",
                "enter": "grow",
                "items": "rounded"
            },
            "message": {
                "place": "top",
                "style": "tone",
                "tooltip": "inverse"
            },
            "mediaCard": {
                "shape": "ogee",
                "imageAspect": "poster",
                "titlePlacement": "below",
                "hoverEffect": "lift",
                "progressStyle": "bar",
                "titleLines": 2
            },
            "navigation": {
                "shell": "topbar",
                "labels": "always",
                "position": "start",
                "tabs": "pills"
            },
            "page": {
                "home": {
                    "sections": [
                        "hero",
                        "libraries",
                        "continueWatching",
                        "latestMedia",
                        "nextUp"
                    ],
                    "shelfDensity": "spacious",
                    "shelves": {
                        "libraries": {
                            "layout": "grid",
                            "shape": "scallop"
                        },
                        "continueWatching": {
                            "layout": "mosaic",
                            "shape": "ticket"
                        },
                        "latestMedia": {
                            "layout": "stagger",
                            "shape": "ogee"
                        },
                        "nextUp": {
                            "layout": "list",
                            "shape": "slant"
                        }
                    }
                },
                "library": {
                    "layout": "grid",
                    "cardAspect": "poster",
                    "filters": "drawer"
                },
                "itemDetails": {
                    "hero": "poster",
                    "facts": "inline",
                    "controls": "pill",
                    "people": "portraits",
                    "sections": [
                        "overview",
                        "mediaInfo",
                        "nextUp",
                        "episodes",
                        "lyrics",
                        "moreFrom",
                        "cast",
                        "schedule",
                        "extras",
                        "chapters",
                        "related"
                    ]
                }
            },
            "header": {
                "anchor": "fixed",
                "search": "field",
                "brand": {
                    "show": "markAndName",
                    "label": "product"
                },
                "density": "spacious",
                "material": {
                    "rest": "surface",
                    "scrolled": "surface"
                },
                "separator": "none",
                "overlap": "none",
                "nav": {
                    "style": "plain"
                }
            },
            "grid": {
                "library": "medium",
                "episodes": "large"
            },
            "sectionTitle": {
                "family": "sans",
                "size": "large",
                "weight": "bold",
                "spacing": "normal",
                "align": "start",
                "case": "none"
            }
        }
    },
    {
        "id": "official.glass",
        "name": "Tesserafin Glass",
        "modes": [
            "dark",
            "light"
        ],
        "presentation": {
            "surface": {
                "variant": "glass",
                "border": "hairline",
                "elevation": "level2"
            },
            "button": {
                "shape": "pill",
                "main": "solid",
                "second": "glass",
                "hover": "glow",
                "press": "shrink"
            },
            "iconButton": {
                "shape": "pill",
                "fill": "glass"
            },
            "field": {
                "style": "glass",
                "shape": "soft",
                "label": "inside"
            },
            "toggle": {
                "settings": "switches",
                "shape": "soft",
                "mark": "check",
                "switch": "filled"
            },
            "slider": {
                "track": "tube",
                "ends": "round",
                "thumb": "round",
                "fill": "solid"
            },
            "overlay": {
                "material": "glass",
                "shape": "soft",
                "edge": "hairline",
                "depth": "raised",
                "veil": "blur",
                "dialog": "center",
                "phone": "sheet",
                "enter": "rise",
                "items": "rounded"
            },
            "message": {
                "place": "top",
                "style": "overlay",
                "tooltip": "overlay"
            },
            "mediaCard": {
                "imageAspect": "poster",
                "titlePlacement": "overlay",
                "hoverEffect": "zoom",
                "progressStyle": "bar"
            },
            "navigation": {
                "shell": "topbar",
                "labels": "always",
                "position": "start",
                "tabs": "pills"
            },
            "header": {
                "nav": {
                    "style": "floating"
                }
            },
            "sectionTitle": {
                "size": "large",
                "weight": "bold"
            },
            "page": {
                "home": {
                    "sections": [
                        "hero",
                        "continueWatching",
                        "nextUp",
                        "latestMedia",
                        "libraries"
                    ],
                    "shelfDensity": "spacious",
                    "backdrop": "ambient",
                    "shelves": {
                        "latestMedia": {
                            "layout": "stagger"
                        },
                        "libraries": {
                            "shape": "circle"
                        }
                    }
                },
                "library": {
                    "layout": "grid",
                    "cardAspect": "backdrop",
                    "filters": "drawer"
                },
                "itemDetails": {
                    "hero": "immersive",
                    "backdrop": "ambient",
                    "facts": "inline",
                    "controls": "pill",
                    "people": "portraits",
                    "sections": [
                        "mediaInfo",
                        "overview",
                        "cast",
                        "nextUp",
                        "episodes",
                        "moreFrom",
                        "lyrics",
                        "extras",
                        "chapters",
                        "schedule",
                        "related"
                    ]
                }
            }
        }
    }
];

export default THEMES;
