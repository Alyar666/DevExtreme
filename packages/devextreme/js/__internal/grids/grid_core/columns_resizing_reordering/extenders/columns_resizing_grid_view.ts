import type { dxElementWrapper } from '@js/core/renderer';
import type { GridView } from '@ts/grids/grid_core/grid_view/grid_view';
import type { ModuleType } from '@ts/grids/grid_core/types';

import { A11yStatusContainerComponent } from '../../grid_view/a11y_status_container_component';
import type { ColumnsResizingGridView } from '../types';

export const columnsResizingGridViewExtender = (
  Base: ModuleType<GridView>,
): ModuleType<ColumnsResizingGridView> => class ColumnsResizingGridViewExtender extends Base {
  private columnResizeStatusElement?: dxElementWrapper;

  // The general status element is overwritten on each data change, so a separate one is used
  private renderColumnResizeStatus(): void {
    const $element = this.element();
    const isResizingEnabled = this.getController('columnsResizer').isResizingEnabled();

    if ($element && isResizingEnabled && !this.columnResizeStatusElement) {
      this.columnResizeStatusElement = A11yStatusContainerComponent({});
      $element.append(this.columnResizeStatusElement);
    }
  }

  public render($rootElement: dxElementWrapper): void {
    super.render($rootElement);
    this.renderColumnResizeStatus();
  }

  public setColumnResizeStatusText(text: string): void {
    this.renderColumnResizeStatus();
    this.columnResizeStatusElement?.text(text);
  }
};
