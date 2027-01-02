import { describe, expect, it } from "vitest";
import { QUALITY_TEMPERATURE_NOTICE, qualityTemperatureObservation } from "@/lib/fridgeObservations";

describe("Observation des températures produits", () => {
  it("annonce l'envoi au département qualité quand le produit est non conforme", () => {
    expect(qualityTemperatureObservation("", true)).toBe(QUALITY_TEMPERATURE_NOTICE);
    expect(qualityTemperatureObservation("RAS", true)).toBe(QUALITY_TEMPERATURE_NOTICE);
  });

  it("conserve la remarque et n'ajoute qu'une seule mention", () => {
    expect(qualityTemperatureObservation("Produit isolé", true)).toBe(`${QUALITY_TEMPERATURE_NOTICE}\nProduit isolé`);
    expect(qualityTemperatureObservation(`${QUALITY_TEMPERATURE_NOTICE}\nProduit isolé`, true)).toBe(`${QUALITY_TEMPERATURE_NOTICE}\nProduit isolé`);
  });

  it("retire la mention automatique si le produit redevient conforme, sans effacer la remarque", () => {
    expect(qualityTemperatureObservation(`${QUALITY_TEMPERATURE_NOTICE}\nProduit isolé`, false)).toBe("Produit isolé");
    expect(qualityTemperatureObservation(null, false)).toBe("");
  });
});
