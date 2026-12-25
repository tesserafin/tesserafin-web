import Fade from '@mui/material/Fade';
import { type Overlays, createTheme } from '@mui/material/styles';
import type {} from '@mui/x-date-pickers/themeAugmentation';
import type {} from '@mui/material/themeCssVarsAugmentation';
import { createElement } from 'react';

import { materialIcon } from 'ui/components/Icon/materialIcon';

/**
 * The one Material theme. Its colours are the custom properties of whatever theme the page shows, so
 * a Material control changes with the rest of the page, and nothing has to be built or loaded for a
 * theme. Both modes read the same properties: the mode is the theme's business, not Material's.
 */

const color = (name: string) => `var(--rf-color-${name})`;
const state = (name: string) => `var(--rf-state-${name})`;
const mix = (name: string, share: number, other = 'transparent') =>
    `color-mix(in oklab, ${color(name)} ${share}%, ${other})`;

/** Material's name for a colour, and the token it stands for. */
const ROLES = {
    primary: 'primary',
    secondary: 'accent',
    error: 'error',
    warning: 'warning',
    info: 'info',
    success: 'success'
} as const;
const STATUSES = ['error', 'warning', 'info', 'success'] as const;

const EXPAND = materialIcon('arrow_drop_down');
const CLOSE = materialIcon('close');
const sign = (name: Parameters<typeof materialIcon>[0]) =>
    createElement(materialIcon(name), { fontSize: 'inherit' });
const ALERT_ICONS = {
    error: sign('error'),
    warning: sign('warning'),
    info: sign('info'),
    success: sign('check_circle')
};

/** `{ primaryTrack: … }`: one entry per role, named the way Material names it. */
const perRole = (suffix: string, value: (token: string) => string) =>
    Object.fromEntries(
        Object.entries(ROLES).map(([role, token]) => [
            `${role}${suffix}`,
            value(token)
        ])
    );
const perStatus = (suffix: string, value: (token: string) => string) =>
    Object.fromEntries(
        STATUSES.map((status) => [`${status}${suffix}`, value(status)])
    );

const palette = {
    common: { background: color('background'), onBackground: color('text') },
    primary: {
        main: color('primary'),
        dark: color('primary-hover'),
        contrastText: color('on-primary')
    },
    secondary: { main: color('accent'), contrastText: color('on-accent') },
    error: { main: color('error'), contrastText: color('on-error') },
    warning: { main: color('warning'), contrastText: color('on-warning') },
    info: { main: color('info'), contrastText: color('on-info') },
    success: { main: color('success'), contrastText: color('on-success') },
    starIcon: { main: color('rating') },
    background: {
        default: color('background'),
        // What floats: menus, dialogs, drawers. A card lies in the page instead, see `MuiPaper`.
        paper: color('surface-raised')
    },
    text: {
        primary: color('text'),
        secondary: color('text-muted'),
        disabled: color('text-disabled')
    },
    divider: color('divider'),
    action: {
        active: color('text-muted'),
        hover: state('hover'),
        hoverOpacity: 0.08,
        selected: state('selected'),
        selectedOpacity: 0.16,
        focus: state('focus'),
        focusOpacity: 0.12,
        activatedOpacity: 0.24,
        disabled: color('text-disabled'),
        disabledBackground: state('focus'),
        disabledOpacity: 0.5
    },
    Alert: {
        ...perStatus('Color', () => color('text')),
        ...perStatus('IconColor', color),
        ...perStatus('StandardBg', (token) =>
            mix(token, 16, color('surface-raised'))
        ),
        ...perStatus('FilledBg', color),
        ...perStatus('FilledColor', (token) => color(`on-${token}`))
    },
    AppBar: {
        defaultBg: color('surface-raised'),
        darkBg: color('surface-raised'),
        darkColor: color('text')
    },
    Avatar: { defaultBg: mix('text', 45, color('background')) },
    Button: {
        inheritContainedBg: color('surface-variant'),
        inheritContainedHoverBg: mix('surface-variant', 88, color('text'))
    },
    Chip: {
        defaultBorder: color('divider'),
        defaultAvatarColor: color('text'),
        defaultIconColor: color('text-muted')
    },
    FilledInput: {
        bg: color('field'),
        hoverBg: mix('text', 13),
        disabledBg: mix('text', 5)
    },
    Input: {
        autofillWebkitBoxShadow: `0 0 0 100px ${mix('primary', 20, color('surface-raised'))} inset`
    },
    LinearProgress: perRole('Bg', (token) => mix(token, 30)),
    Skeleton: { bg: mix('text', 12) },
    Slider: perRole('Track', (token) => mix(token, 35)),
    SpeedDialAction: { fabHoverBg: color('surface-variant') },
    StepConnector: { border: color('divider') },
    StepContent: { border: color('divider') },
    Switch: {
        defaultColor: mix('text', 65, color('background')),
        defaultDisabledColor: mix('text', 35, color('background')),
        ...perRole('DisabledColor', (token) =>
            mix(token, 50, color('background'))
        )
    },
    TableCell: { border: color('divider') }
};

/** A shade on raised paper would grey the theme's own colour. */
const overlays = Array.from({ length: 25 }, () => 'none') as Overlays;
const opacity = {
    inputPlaceholder: 0.55,
    inputUnderline: 0.5,
    switchTrackDisabled: 0.16,
    switchTrack: 0.35
};
const scheme = { palette, overlays, opacity };

const LIST_ICON_WIDTH = 36;

export const MATERIAL_THEME = createTheme({
    cssVariables: {
        // The colours are properties, which only the browser can mix.
        nativeColor: true,
        // Worked out wherever a theme starts, like the tokens they come from.
        rootSelector: '[data-rf-theme]',
        colorSchemeSelector: '[data-rf-mode="%s"]',
        disableCssColorScheme: true
    },
    defaultColorScheme: 'dark',
    // Two names for one thing: a few controls have a rule for the dark mode alone.
    colorSchemes: { dark: scheme, light: scheme },
    typography: {
        fontFamily: 'var(--rf-typography-font-family-base)',
        button: { textTransform: 'none' },
        // Drawn by `ui/components/Title`.
        h1: undefined,
        h2: undefined,
        h3: undefined,
        h4: undefined,
        h5: undefined,
        h6: undefined
    },
    components: {
        MuiAlert: {
            defaultProps: { iconMapping: ALERT_ICONS },
            styleOverrides: {
                // Block content does not fill the container width otherwise.
                message: { flexGrow: 1 }
            }
        },
        MuiAppBar: {
            styleOverrides: { colorTransparent: { color: color('text') } }
        },
        MuiAutocomplete: {
            defaultProps: {
                popupIcon: createElement(EXPAND),
                clearIcon: createElement(CLOSE, { fontSize: 'small' }),
                slotProps: { paper: { 'data-rf-slot': 'menu' } }
            }
        },
        MuiAvatar: { defaultProps: { 'data-rf-slot': 'avatar' } },
        MuiBackdrop: { defaultProps: { 'data-rf-slot': 'veil' } },
        // How a control answers a press is the theme's choice.
        MuiButtonBase: { defaultProps: { disableRipple: true } },
        MuiCheckbox: {
            defaultProps: {
                slotProps: { input: { 'data-rf-slot': 'checkbox' } }
            }
        },
        MuiDateTimePicker: {
            defaultProps: {
                slotProps: { desktopPaper: { 'data-rf-slot': 'menu' } }
            }
        },
        MuiDialog: {
            defaultProps: {
                slotProps: { paper: { 'data-rf-slot': 'dialog' } }
            }
        },
        MuiDialogTitle: {
            defaultProps: { 'data-rf-slot': 'title', 'data-rf-title': 'dialog' }
        },
        MuiFormControl: { defaultProps: { variant: 'filled' } },
        MuiFormHelperText: { defaultProps: { 'data-rf-slot': 'field-help' } },
        MuiIconButton: { defaultProps: { 'data-rf-slot': 'icon-button' } },
        MuiInputBase: { defaultProps: { 'data-rf-slot': 'field' } },
        MuiInputLabel: { defaultProps: { 'data-rf-slot': 'field-label' } },
        MuiListItemIcon: {
            styleOverrides: { root: { minWidth: LIST_ICON_WIDTH } }
        },
        MuiListItemText: {
            styleOverrides: { inset: { paddingLeft: LIST_ICON_WIDTH } }
        },
        MuiListSubheader: {
            styleOverrides: {
                // For the subheaders of a drawer.
                root: { backgroundColor: 'inherit', position: 'initial' }
            }
        },
        MuiPaper: {
            styleOverrides: {
                // Elevation 1 is a card or a panel, part of the page.
                root: ({ ownerState }) =>
                    ownerState.variant === 'outlined' ||
                    (ownerState.elevation ?? 1) < 2
                        ? { backgroundColor: color('surface') }
                        : {}
            }
        },
        MuiMenuItem: { defaultProps: { 'data-rf-slot': 'menu-item' } },
        // The theme says how it comes, Material only how it goes.
        MuiPopover: {
            defaultProps: {
                slots: { transition: Fade },
                slotProps: { paper: { 'data-rf-slot': 'menu' } }
            }
        },
        MuiRadio: {
            defaultProps: {
                slotProps: { input: { 'data-rf-slot': 'radio' } }
            }
        },
        MuiSelect: { defaultProps: { IconComponent: EXPAND } },
        MuiSnackbarContent: { defaultProps: { 'data-rf-slot': 'toast' } },
        MuiSwitch: {
            defaultProps: {
                slotProps: { input: { 'data-rf-slot': 'switch' } }
            }
        },
        MuiTableSortLabel: {
            defaultProps: { IconComponent: materialIcon('arrow_downward') }
        },
        MuiTextField: { defaultProps: { variant: 'filled' } },
        MuiTooltip: {
            defaultProps: {
                slotProps: { tooltip: { 'data-rf-slot': 'tooltip' } }
            }
        }
    }
});
