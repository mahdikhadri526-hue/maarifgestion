import { useEffect, useRef, type TouchEvent } from "react";

// Native scrolling and editing take priority over changing the main table.
export function useTableSwipe<T extends string>(tables: readonly T[], active: T, onChange: (table: T) => void, enabled = true) {
  const start = useRef<{ x: number; y: number; time: number; id: number } | null>(null);
  const surface = useRef<HTMLElement>(null);
  useEffect(() => {
    const element = surface.current;
    if (!element || !enabled) return;
    // React's touch listeners are passive. Claim only an eligible horizontal
    // gesture before the browser takes it; vertical/table scrolling stays native.
    const claimHorizontal = (event: globalThis.TouchEvent) => {
      const origin = start.current;
      if (!origin || event.touches.length !== 1) return;
      const touch = event.touches[0];
      const dx = Math.abs(touch.clientX - origin.x);
      const dy = Math.abs(touch.clientY - origin.y);
      if (dx > 12 && dx > dy * 1.5 && event.cancelable) event.preventDefault();
    };
    element.addEventListener("touchmove", claimHorizontal, { passive: false });
    return () => element.removeEventListener("touchmove", claimHorizontal);
  }, [enabled]);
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
    if (origin) {
      const dx = Math.abs(event.touches[0].clientX - origin.x);
      const dy = Math.abs(event.touches[0].clientY - origin.y);
      if (dy > 20 && dy > dx) start.current = null;
    }
  };
  const onTouchEnd = (event: TouchEvent<HTMLElement>) => {
    const origin = start.current;
    start.current = null;
    if (!enabled || !origin || event.touches.length || Date.now() - origin.time > 1500) return;
    const touch = Array.from(event.changedTouches).find((item) => item.identifier === origin.id);
    if (!touch) return;
    const dx = touch.clientX - origin.x;
    const dy = touch.clientY - origin.y;
    if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    const index = tables.indexOf(active);
    if (index < 0) return;
    const next = tables[index + (dx < 0 ? 1 : -1)];
    if (next !== undefined) onChange(next);
  };
  return { ref: surface, onTouchStart, onTouchMove, onTouchEnd, onTouchCancel: () => { start.current = null; } };
}