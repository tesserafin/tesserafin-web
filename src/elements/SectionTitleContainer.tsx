import React, { FunctionComponent } from 'react';
import { Title } from 'ui';
import IconButtonElement from './IconButtonElement';

type IProps = {
    SectionClassName?: string;
    title?: string;
    isBtnVisible?: boolean;
    btnId?: string;
    btnClassName?: string;
    btnTitle?: string;
    btnIcon?: string;
};
const SectionTitleContainer: FunctionComponent<IProps> = ({
    SectionClassName,
    title,
    isBtnVisible = false,
    btnId,
    btnClassName,
    btnTitle,
    btnIcon
}: IProps) => {
    return (
        <div
            className={`${SectionClassName} sectionTitleContainer flex align-items-center`}
        >
            <Title className='sectionTitle'>{title}</Title>

            {isBtnVisible && (
                <IconButtonElement
                    is='emby-button'
                    id={btnId}
                    className={btnClassName}
                    title={btnTitle}
                    icon={btnIcon}
                />
            )}
        </div>
    );
};

export default SectionTitleContainer;
