import { isCommandKeyPressed } from '@js/common/core/events/utils';
import $ from '@js/core/renderer';
import type { KeyboardKeyDownEvent } from '@ts/events/core/keyboard_processor';
import { Direction } from '@ts/grids/grid_core/keyboard_navigation/const';
import type { HeadersKeyboardNavigationController } from '@ts/grids/grid_core/keyboard_navigation/headers_keyboard_navigation';
import type { ModuleType } from '@ts/grids/grid_core/types';

import { COLUMN_RESIZE_ANNOUNCEMENT_DELAY, COLUMN_RESIZE_STEP } from '../const';
import type { ColumnsResizingGridView } from '../types';
import { getColumnResizeStatusText } from '../utils';

const HEADER_FILTER_CLASS_SELECTOR = '.dx-header-filter';

export const columnsResizingHeadersKeyboardNavigationExtender = (
  Base: ModuleType<HeadersKeyboardNavigationController>,
): ModuleType<
  HeadersKeyboardNavigationController
> => class ColumnsResizingHeadersKeyboardNavigationExtender extends Base {
  private columnResizeAnnouncementTimer?: ReturnType<typeof setTimeout>;

  private isColumnResizeKey({ originalEvent }: KeyboardKeyDownEvent): boolean {
    return originalEvent.altKey
      && !originalEvent.shiftKey
      && !isCommandKeyPressed(originalEvent)
      && $(originalEvent.target).is(`${this.getFocusinSelector()}, ${HEADER_FILTER_CLASS_SELECTOR}`)
      && this.getController('columnsResizer').isResizingEnabled();
  }

  private resizeColumnByKey(e: KeyboardKeyDownEvent): void {
    const { originalEvent } = e;
    const $cell = $(originalEvent.target).closest('td');
    const column = this._getColumnByCellElement($cell, this._getRowIndex($cell.parent()));
    const columnIndex = this._columnsController.getVisibleColumns()
      .findIndex((visibleColumn) => visibleColumn.index === column?.index);
    const sign = this.getDirectionByKeyName(e.keyName) === Direction.Next ? 1 : -1;

    const result = this.getController('columnsResizer')
      .resizeColumnBy(columnIndex, sign * COLUMN_RESIZE_STEP);

    this.announceColumnResize(getColumnResizeStatusText(column?.caption ?? '', result));
    // Alt+Left/Right navigates the browser history on Windows, so it is always prevented
    originalEvent.preventDefault();
  }

  private announceColumnResize(text: string): void {
    const gridView = this.getView('gridView') as ColumnsResizingGridView;

    clearTimeout(this.columnResizeAnnouncementTimer);
    // The same text is announced again only if the element has been cleared before
    gridView.setColumnResizeStatusText('');
    // Only the final width is announced while the key is held
    // eslint-disable-next-line no-restricted-globals
    this.columnResizeAnnouncementTimer = setTimeout(() => {
      gridView.setColumnResizeStatusText(text);
    }, COLUMN_RESIZE_ANNOUNCEMENT_DELAY);
  }

  protected leftRightKeysHandler(e: KeyboardKeyDownEvent): void {
    if (this.isColumnResizeKey(e)) {
      this.resizeColumnByKey(e);
      return;
    }

    super.leftRightKeysHandler(e);
  }

  public dispose(): void {
    clearTimeout(this.columnResizeAnnouncementTimer);
    super.dispose();
  }
};
