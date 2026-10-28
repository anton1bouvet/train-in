export interface AnchorRect {
  right: number;
  bottom: number;
}


export function computePanelPosition(
  anchor: AnchorRect,
  viewportWidth: number,
  viewportHeight: number,
  preferredWidth = 360,
  margin = 8
) {
  const width = Math.min(preferredWidth, viewportWidth - 2 * margin);
  const left = Math.min(Math.max(margin, anchor.right - width), viewportWidth - width - margin);
  const top = anchor.bottom + margin;
  const maxHeight = Math.max(160, viewportHeight - top - margin);
  return { top, left, width, maxHeight };
}
