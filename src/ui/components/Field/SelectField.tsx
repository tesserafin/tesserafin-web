import React, {
    type FC,
    type SelectHTMLAttributes,
    useId,
    useRef
} from 'react';

export interface SelectOption {
    value: string;
    label: string;
}

export interface SelectFieldProps
    extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'onChange'> {
    label: string;
    options: readonly SelectOption[];
    onChange?: (value: string) => void;
    [data: `data-${string}`]: string | undefined;
}

/** A choice among a few, in the frame every field has, with its label inside. */
export const SelectField: FC<SelectFieldProps> = ({
    id,
    label,
    options,
    onChange,
    className,
    hidden,
    ...select
}) => {
    const ownId = useId();
    const control = useRef<HTMLSelectElement>(null);
    return (
        <span
            className={['rf-select-field', className].filter(Boolean).join(' ')}
            data-rf-slot='field'
            hidden={hidden}
        >
            {/* biome-ignore lint/a11y/useKeyWithClickEvents: the keyboard has the control itself. */}
            {/* biome-ignore lint/a11y/noNoninteractiveElementInteractions: a pointer finds one frame, not two parts. */}
            <label
                data-rf-slot='field-label'
                htmlFor={id ?? ownId}
                onClick={() => {
                    // The label is part of the frame: it opens the list as the rest of it does.
                    if (!select.disabled) control.current?.showPicker?.();
                }}
            >
                {label}
            </label>
            <select
                ref={control}
                id={id ?? ownId}
                onChange={(event) => onChange?.(event.target.value)}
                {...select}
            >
                {options.map((option) => (
                    <option key={option.value} value={option.value}>
                        {option.label}
                    </option>
                ))}
            </select>
        </span>
    );
};
