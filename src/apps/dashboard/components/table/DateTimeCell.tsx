import { format } from 'date-fns/format';
import type { MRT_Cell, MRT_RowData } from 'material-react-table';

import { useLocale } from 'hooks/useLocale';

interface CellProps {
    cell: MRT_Cell<MRT_RowData>;
}

const DateTimeCell = ({ cell }: CellProps) => {
    const { dateFnsLocale } = useLocale();

    return format(cell.getValue<Date>(), 'Pp', { locale: dateFnsLocale });
};

export default DateTimeCell;
