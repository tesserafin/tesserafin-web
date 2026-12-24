const ROLES = [
    ['button-submit', 'main'],
    ['submit', 'main'],
    ['raised', 'second'],
    ['button-flat', 'quiet']
] as const;

/** What an older button is to a theme (`ui/components/Button`), from the class it is written with. */
export function buttonSlot(classes: string): Record<string, string> {
    const names = classes.split(/\s+/);
    const role = ROLES.find(([name]) => names.includes(name))?.[1];
    if (!role || names.includes('fab')) return {};
    return {
        'data-rf-slot': 'button',
        'data-rf-button': role,
        ...(names.some((name) => name === 'mini' || name === 'raised-mini') && {
            'data-rf-size': 'small'
        })
    };
}
