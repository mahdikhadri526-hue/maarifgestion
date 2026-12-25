import { useRef, type TouchEvent } from "react";

// Native scrolling and editing take priority over changing the main table.
export function useTableSwipe<T extends string>(tables: readonly T[], active: T, onChange: (table: T) => void, enabled = true) {
  const start = useRef<{ x: number; y: number; time: number; id: number } | null>(null);
  const onTouchStart = (event: TouchEvent<HTMLElement>) => {
    start.current = null;
    if (!enabled || event.touches.length !== 1) return;
    const target = event.target;
    if (!(target instanceof Element) || target.closest('input, textarea, select, button, a, [contenteditable="true"], [role="dialog"], [role="slider"], [data-no-table-swipe]')) return;
    for (let element: Element | null = target; element && element !== event.currentTarget; element = element.parentElement) {
      const overflow = getComputedStyle(element).overflowX;
      if (element.scrollWidth > element.clientWidth && /auto|scroll/.test(overflow)) return;
    }
    const touch = event.touches[0];
    start.current = { x: touch.clientX, y: touch.clientY, time: Date.now(), id: touch.identifier };
  };
  const onTouchMove = (event: TouchEvent<HTMLElement>) => {
    if (event.touches.length !== 1) { start.current = null; return; }
    const origin = start.current;
    if (origin && Math.abs(event.touches[0].clientY - origin.y) > 30) start.current = null;
  };
  const onTouchEnd = (event: TouchEvent<HTMLElement>) => {
    const origin = start.current;
    start.current = null;
    if (!enabled || !origin || event.touches.length || Date.now() - origin.time > 600) return;
    const touch = Array.from(event.changedTouches).find((item) => item.identifier === origin.id);
    if (!touch) return;
    const dx = touch.clientX - origin.x;
    const dy = touch.clientY - origin.y;
    if (Math.abs(dx) < 80 || Math.abs(dy) > 30 || Math.abs(dx) < Math.abs(dy) * 3) return;
    const index = tables.indexOf(active);
    if (index < 0) return;
    const next = tables[index + (dx < 0 ? 1 : -1)];
    if (next !== undefined) onChange(next);
  };
  return { onTouchStart, onTouchMove, onTouchEnd, onTouchCancel: () => { start.current = null; } };
}