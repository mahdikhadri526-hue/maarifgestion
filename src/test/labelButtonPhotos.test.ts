import { describe, expect, it } from "vitest";
import { labelButtonPhoto } from "@/lib/labelButtonPhotos";

describe("Photos des boutons d’étiquettes", () => {
  it.each([
    ["CAFÉ LIÉGOIS", "Café liégeois"],
    ["PECHE CONSERVE", "Pêche en conserve"],
    ["FRUITS MACÉDOINE", "Fruits en macédoine"],
    ["Amande caramélisé", "Amande caramélisée"],
    ["Orange confit", "Orange confite"],
    ["Pâte à gauffre", "Pâte à gaufre"],
  ])("conserve la même photo après correction de %s", (ancien, corrige) => {
    const photo = labelButtonPhoto({ name: ancien });
    expect(photo).not.toBeNull();
    expect(labelButtonPhoto({ name: corrige })).toBe(photo);
  });
  it.each(["Smarties", "Noix topping", "Amande topping", "Amandes topping", "Poudre de cacao", "Poudre cacao", "Tranche Sorbet", "TRC sorbet"])("ajoute une illustration remplaçable pour %s dans toutes les catégories", name => {
    expect(labelButtonPhoto({ name, photo: null })).toMatch(/\.jpg$/);
    expect(labelButtonPhoto({ name, photo: "photo-personnelle" })).toBe("photo-personnelle");
    expect(labelButtonPhoto({ name, photo: "" })).toBe("");
  });
  it.each(["JUS DE CITRON", "JUS DE CITRON SEC", "JUS D’ORANGE", "FRUITS MACÉDOINE", "PAIN DE SAVOIE", "CHOCOLAT BLANC"])("propose une photo remplaçable pour %s", name => {
    expect(labelButtonPhoto({ name, photo: null })).toMatch(/\.jpg$/);
    expect(labelButtonPhoto({ name, photo: "photo-personnelle" })).toBe("photo-personnelle");
  });
  it.each(["SIROP BLANC", "BISCUIT", "BROWNIE", "CAFÉ LIÉGOIS", "L'BASTA", "MACARON CAFE", "MACARON CARAMEL", "MACARON CHOCOLAT", "MACARON CITRON", "MACARON MANGUE", "MACARON PISTACHE", "NÉSTLÉ CARAMEL", "NUTELLA", "PECHE CONSERVE", "SIROP CARAMEL", "SIROP CHOCOLAT", "CREME CHANTILLY", "CONFITURE", "MIEL", "CAKE CITRON", "CAKE MARBRÉ", "Amande caramélisé", "Orange confit", "Bigarreaux", "Pâte à crêpe", "Pâte à gauffre"])("complète la photo de %s", name => {
    expect(labelButtonPhoto({ name, photo: null })).toMatch(/\.jpg$/);
  });
  it("conserve une photo personnelle à la place de l’illustration", () => {
    expect(labelButtonPhoto({ name: "BROWNIE", photo: "data:image/jpeg;base64,personal" })).toBe("data:image/jpeg;base64,personal");
  });
  it("permet de retirer l’illustration sans la réafficher", () => {
    expect(labelButtonPhoto({ name: "BROWNIE", photo: "" })).toBe("");
  });
  it("ne devine pas de photo pour un nouveau produit inconnu", () => {
    expect(labelButtonPhoto({ name: "Produit personnel" })).toBeNull();
  });
});