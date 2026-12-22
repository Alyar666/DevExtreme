import type { dxElementWrapper } from '@js/core/renderer';
import { isDefined } from '@js/core/utils/type';
import type { ColumnHeadersView } from '@ts/grids/grid_core/column_headers/column_headers';
import type { ModuleType } from '@ts/grids/grid_core/types';
import type { CellRenderOptions } from '@ts/grids/grid_core/views/types';

import { COLUMN_RESIZE_SHORTCUTS } from '../const';

export const columnsResizingColumnHeadersViewExtender = (
  Base: ModuleType<ColumnHeadersView>,
): ModuleType<ColumnHeadersView> => class ColumnsResizingColumnHeadersViewExtender extends Base {
  protected _renderCell($row: dxElementWrapper, options: CellRenderOptions): dxElementWrapper {
    const $cell = super._renderCell($row, options);
    const isFocusableHeader = options.row.rowType === 'header' && isDefined($cell.attr('tabindex'));

    if (
      isFocusableHeader
      && this.getController('columnsResizer').canResizeColumnByKeyboard(options.column)
    ) {
      this.setAria('keyshortcuts', COLUMN_RESIZE_SHORTCUTS, $cell);
    }

    return $cell;
  }
};
