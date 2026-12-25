import { describe, expect, it } from "vitest";
import { hasEffectivePermission, type PermissionState } from "@/lib/effectivePermissions";

const state = (patch: Partial<PermissionState> = {}): PermissionState => ({
  signedIn: true, unrestrictedAdmin: false, individualOnly: false,
  hasCustomPermissions: true, permissions: new Set(["edit_stock"]),
  pdvPermissions: new Set(["edit_remaining_stock", "view_recipes"]),
  pdvDenied: new Set(), ...patch,
});

describe("permissions effectives", () => {
  it.each(["view_handover", "view_customer_orders"])("hérite de %s, respecte les refus et conserve les autres droits", (key) => {
    const allowed = state({ pdvPermissions: new Set(["view_recipes", key]) });
    expect(hasEffectivePermission(allowed, key)).toBe(true);
    expect(hasEffectivePermission({ ...allowed, individualDenied: new Set([key]) }, key)).toBe(false);
    expect(hasEffectivePermission({ ...allowed, pdvDenied: new Set([key]) }, key)).toBe(false);
    expect(hasEffectivePermission({ ...allowed, individualDenied: new Set([key]) }, "view_recipes")).toBe(true);
    expect(hasEffectivePermission(state(), key)).toBe(false);
  });
  it("autorise Étiquettes sans donner accès aux recettes et ne l'hérite pas des recettes", () => {
    const labels = state({ permissions: new Set(), pdvPermissions: new Set(["view_labels"]) });
    expect(hasEffectivePermission(labels, "view_labels")).toBe(true);
    expect(hasEffectivePermission(labels, "view_recipes")).toBe(false);
    expect(hasEffectivePermission(state(), "view_labels")).toBe(false);
  });
  it("respecte un refus individuel Étiquettes et attend les droits du PDV", () => {
    const labels = state({ permissions: new Set(), pdvPermissions: new Set(["view_labels"]), individualDenied: new Set(["view_labels"]) });
    expect(hasEffectivePermission(labels, "view_labels")).toBe(false);
    expect(hasEffectivePermission(state({ permissions: new Set(["view_labels"]), pdvPermissions: null }), "view_labels")).toBe(false);
  });
  it("ne déverrouille pas Stock restant avec le droit Stock initial", () => {
    expect(hasEffectivePermission(state(), "edit_stock")).toBe(true);
    expect(hasEffectivePermission(state({ pdvPermissions: new Set() }), "edit_remaining_stock")).toBe(false);
  });
  it("une case utilisateur décochée n'hérite pas du droit du PDV", () => {
    expect(hasEffectivePermission(state({ individualDenied: new Set(["view_recipes"]) }), "view_recipes")).toBe(false);
  });
  it("applique Stock restant coché au PDV malgré un autre droit individuel configuré", () => {
    expect(hasEffectivePermission(state(), "edit_remaining_stock")).toBe(true);
  });
  it("une interdiction PDV bloque Stock restant même accordé à l'utilisateur", () => {
    expect(hasEffectivePermission(state({ permissions: new Set(["edit_remaining_stock"]), pdvDenied: new Set(["edit_remaining_stock"]) }), "edit_remaining_stock")).toBe(false);
  });
  it("hérite des droits PDV sans refus individuel même si d'autres droits sont configurés", () => {
    expect(hasEffectivePermission(state(), "view_recipes")).toBe(true);
    expect(hasEffectivePermission(state({ hasCustomPermissions: false, permissions: new Set() }), "view_recipes")).toBe(true);
  });
  it("ne permet pas de modifier Stock restant avant chargement des droits PDV", () => {
    expect(hasEffectivePermission(state({ permissions: new Set(["edit_remaining_stock"]), pdvPermissions: null }), "edit_remaining_stock")).toBe(false);
  });
  it("respecte les permissions configurées des administrateurs limités", () => {
    expect(hasEffectivePermission(state({ individualOnly: true }), "edit_remaining_stock")).toBe(false);
    expect(hasEffectivePermission(state({ unrestrictedAdmin: true }), "edit_remaining_stock")).toBe(true);
  });
  it("permet le droit explicitement coché et refuse une session absente", () => {
    expect(hasEffectivePermission(state({ permissions: new Set(["edit_remaining_stock"]) }), "edit_remaining_stock")).toBe(true);
    expect(hasEffectivePermission(state({ signedIn: false, unrestrictedAdmin: true }), "edit_remaining_stock")).toBe(false);
  });
});