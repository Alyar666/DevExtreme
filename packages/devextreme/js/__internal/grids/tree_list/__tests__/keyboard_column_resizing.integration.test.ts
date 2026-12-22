import {
  afterEach, beforeEach, describe, expect, it,
} from '@jest/globals';
import $ from '@js/core/renderer';
import { COLUMN_RESIZE_SHORTCUTS } from '@ts/grids/grid_core/columns_resizing_reordering/const';

import { afterTest, beforeTest, createTreeList } from './__mock__/helpers/utils';

describe('Keyboard column resizing', () => {
  beforeEach(beforeTest);

  afterEach(afterTest);

  it('is available in TreeList', async () => {
    const { instance } = await createTreeList({
      dataSource: [{ id: 1, parentId: 0, a: 'a' }],
      columns: [{ dataField: 'id', width: 200 }, { dataField: 'a', width: 200 }],
      columnResizingMode: 'widget',
      allowColumnResizing: true,
    });
    const header = $(instance.element()).find('.dx-header-row > td').get<HTMLElement>(0);
    header.getBoundingClientRect = (): DOMRect => ({ width: 200 } as DOMRect);

    expect(header.getAttribute('aria-keyshortcuts')).toBe(COLUMN_RESIZE_SHORTCUTS);

    header.focus();
    const event = new KeyboardEvent('keydown', {
      key: 'ArrowRight', altKey: true, bubbles: true, cancelable: true,
    });
    header.dispatchEvent(event);

    expect(event.defaultPrevented).toBe(true);
    expect(instance.columnOption('id', 'width')).toBe(210);
  });
});
