import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useState } from "react";
import { StuffSlotsAdmin } from "@/components/StuffSlotsAdmin";
import { DEFAULT_STUFF_SLOTS } from "@/lib/stuffControlSlots";

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe("Gestion des horaires STUFF", () => {
  it("enregistre un nouvel horaire puis retire un horaire existant sans supprimer de contrôle", async () => {
    const save = vi.fn().mockResolvedValue(undefined);
    vi.spyOn(window, "confirm").mockReturnValue(true);
    function Harness() {
      const [slots, setSlots] = useState(DEFAULT_STUFF_SLOTS);
      return <StuffSlotsAdmin slots={slots} disabled={false} onSave={async (next) => { await save(next); setSlots(next); }} />;
    }
    render(<Harness />);
    fireEvent.click(screen.getByRole("button", { name: "Gérer les horaires" }));
    fireEvent.change(screen.getByLabelText("Nouvel horaire STUFF"), { target: { value: "09:30" } });
    fireEvent.click(screen.getByRole("button", { name: "Ajouter" }));
    await waitFor(() => expect(save).toHaveBeenCalledWith([...DEFAULT_STUFF_SLOTS, "09h30"]));
    await waitFor(() => expect(screen.getByRole("button", { name: "Supprimer 08h00" })).not.toBeDisabled());
    fireEvent.click(screen.getByRole("button", { name: "Supprimer 08h00" }));
    await waitFor(() => expect(save).toHaveBeenLastCalledWith([...DEFAULT_STUFF_SLOTS.filter((s) => s !== "08h00"), "09h30"]));
  });

  it("n’enregistre rien si la suppression est annulée", () => {
    vi.spyOn(window, "confirm").mockReturnValue(false);
    const save = vi.fn();
    render(<StuffSlotsAdmin slots={DEFAULT_STUFF_SLOTS} disabled={false} onSave={save} />);
    fireEvent.click(screen.getByRole("button", { name: "Gérer les horaires" }));
    fireEvent.click(screen.getByRole("button", { name: "Supprimer 08h00" }));
    expect(save).not.toHaveBeenCalled();
  });
});