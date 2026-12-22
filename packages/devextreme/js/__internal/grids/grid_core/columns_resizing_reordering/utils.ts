import { each } from '@ts/core/utils/iterator';

import type { ColumnResizeResult, DraggingPanel, DraggingPanelBoundingRect } from './types';

export const getDraggingPanelBoundingRects = (
  draggingPanels: (DraggingPanel | null | undefined)[],
): DraggingPanelBoundingRect[] | null => {
  const boundingRects: DraggingPanelBoundingRect[] = [];

  each(draggingPanels, (_, draggingPanel) => {
    const boundingRect = draggingPanel?.getBoundingRect();

    if (draggingPanel && boundingRect) {
      boundingRects.push({ draggingPanel, boundingRect });
    }
  });

  return boundingRects.length ? boundingRects : null;
};

// TODO: replace with localized messages when the localization team provides the texts
export const getColumnResizeStatusText = (
  caption: string,
  { status, width }: ColumnResizeResult,
): string => {
  switch (status) {
    case 'changed':
      return `${caption}: width ${width} pixels`;
    case 'minReached':
      return `${caption}: minimum width, ${width} pixels`;
    case 'maxReached':
      return `${caption}: maximum width, ${width} pixels`;
    default:
      return `${caption}: width cannot be changed`;
  }
};
