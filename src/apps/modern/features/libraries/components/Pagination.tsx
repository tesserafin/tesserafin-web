import React, { FC, useCallback } from 'react';
import Button from 'ui/components/Button/Button';
import Stack from '@mui/material/Stack';

import globalize from 'lib/globalize';
import type { LibraryViewSettings } from 'types/library';
import { Icon } from 'ui/components/Icon/Icon';

interface PaginationProps {
    setLibraryViewSettings: React.Dispatch<
        React.SetStateAction<LibraryViewSettings>
    >;
    index: number;
    pageSize: number;
    total: number;
    disabled?: boolean;
}

const Pagination: FC<PaginationProps> = ({
    setLibraryViewSettings,
    index,
    pageSize,
    total,
    disabled
}) => {
    const onNextPageClick = useCallback(() => {
        setLibraryViewSettings((prevState) => ({
            ...prevState,
            StartIndex: index + pageSize
        }));
        window.scrollTo(0, 0);
    }, [index, pageSize, setLibraryViewSettings]);

    const onPreviousPageClick = useCallback(() => {
        setLibraryViewSettings((prevState) => ({
            ...prevState,
            StartIndex: Math.max(0, index - pageSize)
        }));
        window.scrollTo(0, 0);
    }, [index, pageSize, setLibraryViewSettings]);

    return (
        <Stack direction='row'>
            <Button
                variant='text'
                color='inherit'
                title={globalize.translate('Previous')}
                disabled={disabled || index == 0}
                onClick={onPreviousPageClick}
            >
                <Icon name='navigate_before' />
            </Button>

            <Button
                variant='text'
                color='inherit'
                title={globalize.translate('Next')}
                disabled={disabled || index + pageSize >= total}
                onClick={onNextPageClick}
            >
                <Icon name='navigate_next' />
            </Button>
        </Stack>
    );
};

export default Pagination;
