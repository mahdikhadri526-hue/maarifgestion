import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeAll, describe, it, expect, vi } from "vitest";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { HandoverManagerInput } from "@/components/HandoverManagerInput";
import { NameSelect } from "@/components/ui/name-select";

beforeAll(() => { HTMLElement.prototype.scrollIntoView = vi.fn(); });

function Menu({ native = false }: { native?: boolean }) {
  const [value, setValue] = useState("");
  return <>{native ? <NameSelect aria-label="Collaborateur" value={value} onChange={e => setValue(e.target.value)}><option value="">Choisir</option><option value="id-1">Émilie Khadri</option><option value="id-2">Salah</option></NameSelect> : <Select value={value} onValueChange={setValue}><SelectTrigger aria-label="Collaborateur"><SelectValue placeholder="Choisir" /></SelectTrigger><SelectContent searchable><SelectItem value="id-1">Émilie Khadri</SelectItem><SelectItem value="id-2">Salah</SelectItem></SelectContent></Select>}<p>Valeur : {value}</p></>;
}
describe("Recherche des noms", () => {
  it.each([false, true])("filtre sans accents et garde la valeur du choix (natif : %s)", async native => {
    render(<Menu native={native} />);
    fireEvent.keyDown(screen.getByRole("combobox", { name: "Collaborateur" }), { key: "ArrowDown" });
    const search = await screen.findByRole("textbox", { name: "Rechercher un nom" });
    fireEvent.change(search, { target: { value: "emilie" } });
    expect(screen.queryByRole("option", { name: "Salah" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("option", { name: "Émilie Khadri" }));
    expect(screen.getByText("Valeur : id-1")).toBeVisible();
  });
  it("affiche aucun résultat sans créer un nouveau nom", async () => {
    render(<Menu />);
    fireEvent.keyDown(screen.getByRole("combobox"), { key: "ArrowDown" });
    fireEvent.change(await screen.findByRole("textbox"), { target: { value: "inconnu" } });
    expect(screen.getByText("Aucun nom trouvé.")).toBeVisible();
    expect(screen.queryAllByRole("option")).toHaveLength(0);
    expect(screen.getByText("Valeur :")).toBeVisible();
  });
  it("filtre les managers sans supprimer la saisie libre de passation", () => {
    function Form() { const [value, setValue] = useState(""); return <><label htmlFor="manager-search">Manager</label><HandoverManagerInput id="manager-search" managers={["Émilie", "Salah"]} value={value} onChange={setValue} /></>; }
    render(<Form />);
    const input = screen.getByRole("combobox", { name: "Manager" });
    fireEvent.change(input, { target: { value: "emilie" } });
    expect(screen.getByRole("option", { name: "Émilie" })).toBeVisible();
    expect(screen.queryByRole("option", { name: "Salah" })).not.toBeInTheDocument();
    fireEvent.change(input, { target: { value: "Nouveau manager" } });
    expect(input).toHaveValue("Nouveau manager");
    expect(screen.getByText("Aucun nom trouvé. Vous pouvez écrire le nom.")).toBeVisible();
  });
});