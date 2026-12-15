import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FridgeLimitsAdmin } from "./FridgeLimitsAdmin";

const mocks = vi.hoisted(() => ({ upsert: vi.fn().mockResolvedValue({ error: null }), toast: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: () => ({ upsert: mocks.upsert }) } }));
vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast: mocks.toast }) }));
afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe("recopie et modification individuelle dans les températures conformes", () => {
  it("recopie dans une autre zone, garde les positifs séparés et enregistre une correction individuelle", async () => {
    render(<FridgeLimitsAdmin pdvId="pdv-test" limits={{}} onChanged={vi.fn()} equipments={[
      { code: "N1", name: "Frigo négatif 1", type: "Frigo négatif", zone: "Salle" },
      { code: "N2", name: "Frigo négatif 2", type: "Frigo négatif", zone: "Emporter" },
      { code: "P1", name: "Frigo positif 1", type: "Frigo positif", zone: "Salle" },
    ]} />);
    fireEvent.click(screen.getByRole("button", { name: "Températures conformes" }));
    const min = screen.getByLabelText("Frigo négatif 1 Salle — matériel minimum");
    const max = screen.getByLabelText("Frigo négatif 1 Salle — matériel maximum");
    const copy = screen.getByRole("button", { name: "Frigo négatif 1 Salle — appliquer la plage matériel aux autres négatifs" });
    expect(copy).toBeDisabled();
    fireEvent.change(min, { target: { value: "-23" } });
    fireEvent.change(max, { target: { value: "-18" } });
    expect(copy).toBeEnabled();
    fireEvent.click(copy);
    expect(screen.getByLabelText("Frigo négatif 2 Emporter — matériel minimum")).toHaveValue("-23");
    expect(screen.getByLabelText("Frigo positif 1 Salle — matériel minimum")).toHaveValue("");
    fireEvent.change(screen.getByLabelText("Frigo négatif 2 Emporter — matériel maximum"), { target: { value: "-20" } });
    expect(max).toHaveValue("-18");
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer pour le PDV" }));
    await waitFor(() => expect(mocks.upsert).toHaveBeenCalledWith([
      expect.objectContaining({ pdv_id: "pdv-test", equipment_code: "N1", temp_min: -23, temp_max: -18 }),
      expect.objectContaining({ pdv_id: "pdv-test", equipment_code: "N2", temp_min: -23, temp_max: -20 }),
    ], { onConflict: "pdv_id,equipment_code" }));
  });
});