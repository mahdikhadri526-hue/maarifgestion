import { beforeEach, describe, expect, it, vi } from "vitest";
import { addClaimProduct, claimProductName, getClaimProducts, mergeClaimProducts } from "@/lib/claimsData";

const mocks = vi.hoisted(() => ({ insert: vi.fn(), from: vi.fn() }));
vi.mock("@/lib/db", () => ({ supabase: { from: (...args: unknown[]) => mocks.from(...args) } }));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.insert.mockResolvedValue({ error: null });
  mocks.from.mockReturnValue({ insert: mocks.insert });
});

describe("Nouveaux produits des réclamations et retours", () => {
  it("conserve les produits existants et ajoute les nouveaux sans doublon", () => {
    const products = mergeClaimProducts(["  Nouveau dessert  ", "nouveau dessert", "coupe maison"]);
    expect(products).toContain("Coupe Maison");
    expect(products.filter((p) => p.toLowerCase() === "nouveau dessert")).toEqual(["Nouveau dessert"]);
    expect(products.filter((p) => p.toLowerCase() === "coupe maison")).toEqual(["Coupe Maison"]);
  });
  it("normalise le nom et refuse un nom vide ou trop long", () => {
    expect(claimProductName("  Dessert   spécial  ")).toBe("Dessert spécial");
    expect(() => claimProductName("  ")).toThrow("Nom du produit obligatoire");
    expect(() => claimProductName("a".repeat(121))).toThrow("120 caractères");
  });
  it("enregistre le produit seulement dans le PDV demandé", async () => {
    await expect(addClaimProduct("  Dessert spécial ", "pdv-a")).resolves.toBe("Dessert spécial");
    expect(mocks.from).toHaveBeenCalledWith("claim_products");
    expect(mocks.insert).toHaveBeenCalledWith({ pdv_id: "pdv-a", name: "Dessert spécial" });
  });
  it("refuse les doublons existants sans écriture", async () => {
    await expect(addClaimProduct("coupe maison", "pdv-a")).rejects.toThrow("existe déjà");
    expect(mocks.insert).not.toHaveBeenCalled();
  });
  it("signale les doublons ajoutés et les refus de sauvegarde", async () => {
    mocks.insert.mockResolvedValueOnce({ error: { code: "23505" } });
    await expect(addClaimProduct("Dessert spécial", "pdv-a")).rejects.toThrow("existe déjà");
    mocks.insert.mockResolvedValueOnce({ error: new Error("Accès refusé") });
    await expect(addClaimProduct("Dessert spécial", "pdv-a")).rejects.toThrow("Accès refusé");
  });
  it("relit tous les produits du PDV même avec un petit plafond de réponse", async () => {
    const range = vi.fn().mockResolvedValueOnce({ data: [{ id: "1", name: "Dessert A" }] })
      .mockResolvedValueOnce({ data: [{ id: "2", name: "Dessert B" }] }).mockResolvedValueOnce({ data: [] });
    const eq = vi.fn();
    const query = { select: vi.fn(), eq, order: vi.fn(), range };
    query.select.mockReturnValue(query); eq.mockReturnValue(query); query.order.mockReturnValue(query);
    mocks.from.mockReturnValue(query);
    await expect(getClaimProducts("pdv-b")).resolves.toEqual(["Dessert A", "Dessert B"]);
    expect(eq).toHaveBeenCalledWith("pdv_id", "pdv-b");
    expect(range.mock.calls).toEqual([[0, 499], [1, 500], [2, 501]]);
  });
});