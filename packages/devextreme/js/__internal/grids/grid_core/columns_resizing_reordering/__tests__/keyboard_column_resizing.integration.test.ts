import {
  afterEach, beforeEach, describe, expect, it, jest,
} from '@jest/globals';
import $ from '@js/core/renderer';
import type { Properties as DataGridProperties } from '@js/ui/data_grid';
import gridCore from '@ts/grids/data_grid/core';
import type { DataGridInstance } from '@ts/grids/grid_core/__tests__/__mock__/helpers/utils';
import {
  afterTest,
  beforeTest,
  createDataGrid,
} from '@ts/grids/grid_core/__tests__/__mock__/helpers/utils';
import type { KeyDownEventSpies } from '@ts/grids/grid_core/keyboard_navigation/__tests__/helpers/utils';
import { triggerHeadersKeyDown } from '@ts/grids/grid_core/keyboard_navigation/__tests__/helpers/utils';

import { COLUMN_RESIZE_ANNOUNCEMENT_DELAY, COLUMN_RESIZE_SHORTCUTS } from '../const';

const CONTENT_WIDTH = 600;

const getWidths = (instance: DataGridInstance): unknown[] => instance
  .getVisibleColumns()
  .map(({ width }) => width);

// JSDOM has no layout: the visible width of a header is taken from the column options
const mockHeaderWidths = (instance: DataGridInstance): void => {
  const columnHeadersView = instance.getView('columnHeadersView');
  const getHeaderElement = columnHeadersView.getHeaderElement.bind(columnHeadersView);

  jest.spyOn(columnHeadersView, 'getHeaderElement').mockImplementation((index) => {
    const $header = getHeaderElement(index);
    const element = $header.get(0) as HTMLElement | undefined;

    if (element) {
      element.getBoundingClientRect = (): DOMRect => ({
        width: Number(instance.getVisibleColumns()[index].width),
      } as DOMRect);
    }

    return $header;
  });
  jest.spyOn(columnHeadersView, 'getColumnWidths')
    .mockImplementation(() => getWidths(instance).map(Number));
};

const createGrid = async (options: DataGridProperties = {}): Promise<DataGridInstance> => {
  const { instance } = await createDataGrid({
    dataSource: [{
      id: 1, a: 'a', b: 'b', c: 'c',
    }],
    keyExpr: 'id',
    allowColumnResizing: true,
    columnMinWidth: 50,
    columns: [
      { dataField: 'a', width: 200 },
      { dataField: 'b', width: 200 },
      { dataField: 'c', width: 200 },
    ],
    ...options,
  });
  const rowsView = instance.getView('rowsView');

  jest.spyOn(rowsView, 'contentWidth').mockReturnValue(CONTENT_WIDTH);
  mockHeaderWidths(instance);

  return instance;
};

const getHeaderCell = (instance: DataGridInstance, caption: string): HTMLElement => {
  const cells = $(instance.element()).find('.dx-header-row > td').toArray() as HTMLElement[];
  const cell = cells.find((element) => element.textContent?.trim() === caption);

  if (!cell) {
    throw new Error(`There is no '${caption}' header cell`);
  }

  return cell;
};

const press = (
  instance: DataGridInstance,
  target: Element,
  keyName: 'leftArrow' | 'rightArrow',
  modifiers: Parameters<typeof triggerHeadersKeyDown>[3] = { altKey: true },
): KeyDownEventSpies => triggerHeadersKeyDown(instance, keyName, target, modifiers);

const getStatusTexts = (instance: DataGridInstance): string[] => $(instance.element())
  .find('[role="status"]')
  .toArray()
  .map((element) => element.textContent ?? '');

const hasStatusText = (instance: DataGridInstance, text: string): boolean => (
  getStatusTexts(instance).includes(text)
);

const waitForAnnouncement = (): void => {
  jest.advanceTimersByTime(COLUMN_RESIZE_ANNOUNCEMENT_DELAY);
};

describe('Keyboard column resizing', () => {
  beforeEach(beforeTest);

  afterEach(afterTest);

  describe('width', () => {
    it.each([
      { keyName: 'rightArrow', rtlEnabled: false, widths: [210, 190, 200] },
      { keyName: 'leftArrow', rtlEnabled: false, widths: [190, 210, 200] },
      { keyName: 'rightArrow', rtlEnabled: true, widths: [190, 210, 200] },
      { keyName: 'leftArrow', rtlEnabled: true, widths: [210, 190, 200] },
    ] as const)('Alt+$keyName with rtlEnabled=$rtlEnabled changes the column and the next one', async ({ keyName, rtlEnabled, widths }) => {
      const instance = await createGrid({ rtlEnabled });

      const { preventDefault } = press(instance, getHeaderCell(instance, 'A'), keyName);

      expect(getWidths(instance)).toEqual(widths);
      expect(preventDefault).toHaveBeenCalledTimes(1);
    });

    it('changes only the column in the widget mode', async () => {
      const instance = await createGrid({ columnResizingMode: 'widget' });

      press(instance, getHeaderCell(instance, 'A'), 'rightArrow');

      expect(getWidths(instance)).toEqual([210, 200, 200]);
    });

    it('does not write an invisible width of the last column in the widget mode', async () => {
      const instance = await createGrid({ columnResizingMode: 'widget' });

      press(instance, getHeaderCell(instance, 'C'), 'leftArrow');

      expect(getWidths(instance)).toEqual([200, 200, 200]);
    });

    it('stops at the minimum width of the column', async () => {
      const instance = await createGrid({ columnMinWidth: 195 });

      press(instance, getHeaderCell(instance, 'A'), 'leftArrow');
      press(instance, getHeaderCell(instance, 'A'), 'leftArrow');

      expect(getWidths(instance)).toEqual([195, 205, 200]);
    });

    it('stops at the minimum width of the next column', async () => {
      const instance = await createGrid({ columnMinWidth: 195 });

      press(instance, getHeaderCell(instance, 'A'), 'rightArrow');
      press(instance, getHeaderCell(instance, 'A'), 'rightArrow');

      expect(getWidths(instance)).toEqual([205, 195, 200]);
    });

    it('changes the column when only the column options allow resizing', async () => {
      const instance = await createGrid({
        allowColumnResizing: false,
        columns: [
          { dataField: 'a', width: 200, allowResizing: true },
          { dataField: 'b', width: 200, allowResizing: true },
        ],
      });

      press(instance, getHeaderCell(instance, 'A'), 'rightArrow');

      expect(getWidths(instance)).toEqual([210, 190]);
    });

    it('fires resizeStarted so that open dropdowns are closed', async () => {
      const instance = await createGrid();
      const resizeStarted = jest.fn();
      instance.getController('columnsResizer').resizeStarted.add(resizeStarted);

      press(instance, getHeaderCell(instance, 'A'), 'rightArrow');

      expect(resizeStarted).toHaveBeenCalledTimes(1);
      expect(instance.getController('columnsResizer').isResizing()).toBe(false);
    });
  });

  describe('when the width cannot be changed', () => {
    it.each([
      { title: 'the column disallows resizing', caption: 'A', columns: [{ dataField: 'a', width: 200, allowResizing: false }, { dataField: 'b', width: 200 }] },
      { title: 'the next column disallows resizing', caption: 'A', columns: [{ dataField: 'a', width: 200 }, { dataField: 'b', width: 200, allowResizing: false }] },
      { title: 'the column is the last one', caption: 'B', columns: [{ dataField: 'a', width: 200 }, { dataField: 'b', width: 200 }] },
      { title: 'the header is a band', caption: 'Band', columns: [{ caption: 'Band', columns: [{ dataField: 'a', width: 200 }, { dataField: 'b', width: 200 }] }] },
    ])('keeps the widths and prevents the browser navigation if $title', async ({ caption, columns }) => {
      const instance = await createGrid({ columns });

      const { preventDefault } = press(instance, getHeaderCell(instance, caption), 'rightArrow');
      waitForAnnouncement();

      expect(getWidths(instance)).toEqual([200, 200]);
      expect(preventDefault).toHaveBeenCalledTimes(1);
      expect(hasStatusText(instance, `${caption}: width cannot be changed`)).toBe(true);
    });
  });

  describe('when the key is not handled', () => {
    it('does nothing if resizing is disabled', async () => {
      const instance = await createGrid({ allowColumnResizing: false });

      const { preventDefault } = press(instance, getHeaderCell(instance, 'A'), 'rightArrow');

      expect(getWidths(instance)).toEqual([200, 200, 200]);
      expect(preventDefault).toHaveBeenCalledTimes(0);
    });

    it.each([
      { altKey: true, shiftKey: true },
      { shiftKey: true },
      {},
    ])('does nothing with modifiers %j', async (modifiers) => {
      const instance = await createGrid();

      const { preventDefault } = press(instance, getHeaderCell(instance, 'A'), 'rightArrow', modifiers);

      expect(getWidths(instance)).toEqual([200, 200, 200]);
      expect(preventDefault).toHaveBeenCalledTimes(0);
    });

    it('does nothing in a filter row editor', async () => {
      const instance = await createGrid({ filterRow: { visible: true } });
      const input = $(instance.element()).find('.dx-datagrid-filter-row input').get<HTMLElement>(0);

      const { preventDefault } = press(instance, input, 'rightArrow');

      expect(getWidths(instance)).toEqual([200, 200, 200]);
      expect(preventDefault).toHaveBeenCalledTimes(0);
    });

    it('does nothing if onKeyDown sets handled', async () => {
      const instance = await createGrid({
        onKeyDown: (e) => { e.handled = true; },
      });

      const { preventDefault } = press(instance, getHeaderCell(instance, 'A'), 'rightArrow');

      expect(getWidths(instance)).toEqual([200, 200, 200]);
      expect(preventDefault).toHaveBeenCalledTimes(0);
    });

    it('reorders the column on Ctrl+Alt+Right', async () => {
      const instance = await createGrid({ allowColumnReordering: true });

      press(instance, getHeaderCell(instance, 'A'), 'rightArrow', { ctrlKey: true, altKey: true });

      expect(instance.getVisibleColumns().map(({ dataField }) => dataField)).toEqual(['b', 'a', 'c']);
      expect(getWidths(instance)).toEqual([200, 200, 200]);
    });
  });

  it('changes the width when the header filter icon is focused', async () => {
    const instance = await createGrid({ headerFilter: { visible: true } });
    const icon = $(getHeaderCell(instance, 'A')).find('.dx-header-filter').get<HTMLElement>(0);

    press(instance, icon, 'rightArrow');

    expect(getWidths(instance)).toEqual([210, 190, 200]);
  });

  describe('announcement', () => {
    it('contains the new width after the delay', async () => {
      const instance = await createGrid();

      press(instance, getHeaderCell(instance, 'A'), 'rightArrow');

      expect(hasStatusText(instance, 'A: width 210 pixels')).toBe(false);

      waitForAnnouncement();

      expect(hasStatusText(instance, 'A: width 210 pixels')).toBe(true);
    });

    it('contains only the final width while the key is held', async () => {
      const instance = await createGrid();
      const setText = jest.spyOn(instance.getView('gridView') as never, 'setColumnResizeStatusText' as never);

      press(instance, getHeaderCell(instance, 'A'), 'rightArrow');
      press(instance, getHeaderCell(instance, 'A'), 'rightArrow');
      press(instance, getHeaderCell(instance, 'A'), 'rightArrow');
      waitForAnnouncement();

      const texts = (setText.mock.calls as unknown[][]).map(([text]) => text).filter(Boolean);
      expect(texts).toEqual(['A: width 230 pixels']);
    });

    it.each([
      { keyName: 'leftArrow', text: 'A: minimum width, 200 pixels' },
      { keyName: 'rightArrow', text: 'A: maximum width, 200 pixels' },
    ] as const)('is cleared and repeated at the limit on $keyName', async ({ keyName, text }) => {
      const instance = await createGrid({ columnMinWidth: 200 });

      press(instance, getHeaderCell(instance, 'A'), keyName);
      waitForAnnouncement();
      expect(hasStatusText(instance, text)).toBe(true);

      press(instance, getHeaderCell(instance, 'A'), keyName);
      expect(hasStatusText(instance, text)).toBe(false);

      waitForAnnouncement();
      expect(hasStatusText(instance, text)).toBe(true);
    });

    it('is not made after the controller is disposed', async () => {
      const instance = await createGrid();
      const setText = jest.spyOn(instance.getView('gridView') as never, 'setColumnResizeStatusText' as never);

      press(instance, getHeaderCell(instance, 'A'), 'rightArrow');
      instance.getController('headersKeyboardNavigation').dispose();
      setText.mockClear();
      waitForAnnouncement();

      expect(setText).toHaveBeenCalledTimes(0);
    });

    it('has no element while resizing is disabled', async () => {
      const disabled = await createGrid({ allowColumnResizing: false });
      const count = getStatusTexts(disabled).length;

      disabled.option('allowColumnResizing', true);
      press(disabled, getHeaderCell(disabled, 'A'), 'rightArrow');

      expect(getStatusTexts(disabled)).toHaveLength(count + 1);
    });
  });

  describe('without the columnsResizingReordering module', () => {
    const { modules } = gridCore;
    const originalModules = [...modules];

    beforeEach(() => {
      const otherModules = originalModules
        .filter(({ name }) => name !== 'columnsResizingReordering' && name !== 'aiColumn');
      modules.splice(0, modules.length, ...otherModules);
    });

    afterEach(() => {
      modules.splice(0, modules.length, ...originalModules);
    });

    it('renders the headers and does not handle the key', async () => {
      const instance = await createGrid();

      const { preventDefault } = press(instance, getHeaderCell(instance, 'A'), 'rightArrow');

      expect(getWidths(instance)).toEqual([200, 200, 200]);
      expect(preventDefault).toHaveBeenCalledTimes(0);
    });
  });

  describe('aria-keyshortcuts', () => {
    const getCaptionsWithShortcuts = (instance: DataGridInstance): string[] => $(instance.element())
      .find(`[aria-keyshortcuts="${COLUMN_RESIZE_SHORTCUTS}"]`)
      .toArray()
      .map((element) => element.textContent?.trim() ?? '');

    it.each([
      { title: 'the nextColumn mode', options: {}, captions: ['A', 'B'] },
      { title: 'the widget mode', options: { columnResizingMode: 'widget' }, captions: ['A', 'B', 'C'] },
      { title: 'disabled resizing', options: { allowColumnResizing: false }, captions: [] },
      { title: 'disabled keyboard navigation', options: { keyboardNavigation: { enabled: false } }, captions: [] },
      {
        title: 'a column that disallows resizing',
        options: { columnResizingMode: 'widget', columns: ['a', { dataField: 'b', allowResizing: false }, 'c'] },
        captions: ['A', 'C'],
      },
      {
        title: 'a band',
        options: { columnResizingMode: 'widget', columns: [{ caption: 'Band', columns: ['a', 'b'] }] },
        captions: ['A', 'B'],
      },
    ] as { title: string; options: DataGridProperties; captions: string[] }[])('is set only on resizable headers with $title', async ({ options, captions }) => {
      const instance = await createGrid(options);

      expect(getCaptionsWithShortcuts(instance)).toEqual(captions);
    });

    it('is updated when allowColumnResizing is changed at runtime', async () => {
      const instance = await createGrid({ allowColumnResizing: false });

      instance.option('allowColumnResizing', true);
      expect(getCaptionsWithShortcuts(instance)).toEqual(['A', 'B']);

      instance.option('allowColumnResizing', false);
      expect(getCaptionsWithShortcuts(instance)).toEqual([]);
    });
  });
});
