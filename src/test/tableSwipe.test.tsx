import { fireEvent, render, screen } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { useTableSwipe } from "@/hooks/useTableSwipe";

function Harness({ change, enabled = true }: { change: (table: string) => void; enabled?: boolean }) {
  const swipe = useTableSwipe(["first", "second", "third"], "second", change, enabled);
  return <main {...swipe}><p>Zone tactile</p><input aria-label="Saisie" /><div role="dialog">Fenêtre</div><div data-testid="scroll" style={{ overflowX: "auto" }}>Tableau large</div></main>;
}
function gesture(target: Element, dx = -160, dy = 0, count = 1) {
  fireEvent.touchStart(target, { touches: Array.from({ length: count }, (_, identifier) => ({ identifier, clientX: 250, clientY: 200 })) });
  fireEvent.touchMove(target, { touches: [{ identifier: 0, clientX: 250 + dx, clientY: 200 + dy }] });
  fireEvent.touchEnd(target, { touches: [], changedTouches: [{ identifier: 0, clientX: 250 + dx, clientY: 200 + dy }] });
}
describe("Navigation tactile entre tables", () => {
  it("change dans les deux sens", () => {
    const change = vi.fn(); render(<Harness change={change} />);
    gesture(screen.getByText("Zone tactile")); expect(change).toHaveBeenLastCalledWith("third");
    gesture(screen.getByText("Zone tactile"), 160); expect(change).toHaveBeenLastCalledWith("first");
  });
  it("ignore défilement vertical, petits gestes et plusieurs doigts", () => {
    const change = vi.fn(); render(<Harness change={change} />);
    gesture(screen.getByText("Zone tactile"), -160, 100);
    gesture(screen.getByText("Zone tactile"), -40);
    gesture(screen.getByText("Zone tactile"), -160, 0, 2);
    expect(change).not.toHaveBeenCalled();
  });
  it("préserve les saisies, fenêtres et tableaux défilants", () => {
    const change = vi.fn(); render(<Harness change={change} />);
    gesture(screen.getByLabelText("Saisie")); gesture(screen.getByRole("dialog"));
    const scroll = screen.getByTestId("scroll");
    Object.defineProperty(scroll, "scrollWidth", { value: 600 });
    Object.defineProperty(scroll, "clientWidth", { value: 300 });
    gesture(scroll); expect(change).not.toHaveBeenCalled();
  });
  it("désactive le geste et abandonne un geste annulé", () => {
    const change = vi.fn(); const { rerender } = render(<Harness change={change} enabled={false} />);
    gesture(screen.getByText("Zone tactile")); expect(change).not.toHaveBeenCalled();
    rerender(<Harness change={change} />);
    const main = screen.getByRole("main");
    fireEvent.touchStart(main, { touches: [{ identifier: 0, clientX: 250, clientY: 200 }] });
    fireEvent.touchCancel(main);
    fireEvent.touchEnd(main, { touches: [], changedTouches: [{ identifier: 0, clientX: 50, clientY: 200 }] });
    expect(change).not.toHaveBeenCalled();
  });
});