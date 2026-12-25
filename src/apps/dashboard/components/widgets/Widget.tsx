import Box from '@mui/material/Box';
import Button from 'ui/components/Button/Button';
import Typography from '@mui/material/Typography';
import React from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { Icon } from 'ui/components/Icon/Icon';

type WidgetProps = {
    title: string;
    href: string;
    children: React.ReactNode;
};

const Widget = ({ title, href, children }: WidgetProps) => {
    return (
        <Box>
            <Button
                component={RouterLink}
                to={href}
                variant='text'
                color='inherit'
                endIcon={<Icon name='chevron_right' />}
                sx={{
                    marginTop: 1,
                    marginBottom: 1
                }}
            >
                <Typography variant='h3' component='span'>
                    {title}
                </Typography>
            </Button>

            {children}
        </Box>
    );
};

export default Widget;
