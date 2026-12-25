import classNames from 'classnames';
import React, {
    type DetailedHTMLProps,
    type InputHTMLAttributes,
    forwardRef
} from 'react';

import './emby-input.scss';

interface InputProps
    extends DetailedHTMLProps<
        InputHTMLAttributes<HTMLInputElement>,
        HTMLInputElement
    > {
    id: string;
    label?: string;
}

const Input = forwardRef<HTMLInputElement, InputProps>(
    ({ id, label, className, ...props }, ref) => (
        <>
            <label
                data-rf-slot='field-label'
                htmlFor={id}
                className='inputLabel'
            >
                {label}
            </label>
            <input
                ref={ref}
                id={id}
                data-rf-slot='field'
                className={classNames('emby-input', className)}
                {...props}
            />
        </>
    )
);

Input.displayName = 'Input';

export default Input;
