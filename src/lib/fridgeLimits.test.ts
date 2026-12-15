import { describe, expect, it } from "vitest";
import { evaluateConformity, formatRange, normalizeLimitRange, parseLimitInput, productTemperatureRequirementMet } from "./fridgeLimits";

describe("températures conformes fixées par l'administrateur", () => {
  it("déclare non conforme une température au-dessus du maximum du matériel", () => {
    expect(evaluateConformity(-12, -22, -18)).toBe("non_conforme");
    expect(evaluateConformity(6, 0, 4)).toBe("non_conforme");
  });

  it("accepte les températures négatives plus froides que -23 pour une plage -23 à -18", () => {
    for (const temperature of [-23.1, -23.2, -24, -25]) {
      expect(evaluateConformity(temperature, -23, -18)).toBe("conforme");
      expect(evaluateConformity(temperature, -18, -23)).toBe("conforme");
    }
    expect(evaluateConformity(-18, -23, -18)).toBe("conforme");
    expect(evaluateConformity(-17.9, -23, -18)).toBe("non_conforme");
  });

  it("accepte les températures positives plus froides que 1 pour une plage 1 à 4", () => {
    for (const temperature of [0.9, 0.8, 0.7, 0]) {
      expect(evaluateConformity(temperature, 1, 4)).toBe("conforme");
      expect(evaluateConformity(temperature, 4, 1)).toBe("conforme");
    }
    expect(evaluateConformity(4, 1, 4)).toBe("conforme");
    expect(evaluateConformity(4.1, 1, 4)).toBe("non_conforme");
  });

  it("déclare conforme une température dans la plage, bornes comprises", () => {
    expect(evaluateConformity(-18, -22, -18)).toBe("conforme");
    expect(evaluateConformity(-22, -22, -18)).toBe("conforme");
    expect(evaluateConformity(3, 0, 4)).toBe("conforme");
  });

  it("accepte une seule borne", () => {
    expect(evaluateConformity(-19, null, -18)).toBe("conforme");
    expect(evaluateConformity(-17, null, -18)).toBe("non_conforme");
    expect(evaluateConformity(-1, 0, null)).toBe("non_conforme");
  });

  it("ne décide rien sans plage ou sans température", () => {
    expect(evaluateConformity(-12, null, null)).toBe("");
    expect(evaluateConformity(null, -22, -18)).toBe("");
  });

  it("lit les saisies de l'administrateur", () => {
    expect(parseLimitInput("-18")).toBe(-18);
    expect(parseLimitInput("+4,5")).toBe(4.5);
    expect(parseLimitInput("")).toBeNull();
    expect(parseLimitInput("abc")).toBeUndefined();
    expect(formatRange(-22, -18)).toBe("-18 °C maximum (plus froid accepté)");
    expect(formatRange(null, 4)).toBe("+4 °C maximum");
  });

  it("enregistre les deux bornes même si elles sont saisies dans l'ordre inverse", () => {
    expect(normalizeLimitRange(-18, -22)).toEqual([-22, -18]);
    expect(normalizeLimitRange(4, 0)).toEqual([0, 4]);
    expect(normalizeLimitRange(-22, -18)).toEqual([-22, -18]);
    expect(normalizeLimitRange(null, -18)).toEqual([null, -18]);
    expect(normalizeLimitRange(0, null)).toEqual([0, null]);
  });

  it("refuse un relevé NC sans température des produits numérique", () => {
    expect(productTemperatureRequirementMet("non_conforme", null)).toBe(false);
    expect(productTemperatureRequirementMet("non_conforme", undefined)).toBe(false);
    expect(productTemperatureRequirementMet("non_conforme", Number.NaN)).toBe(false);
    expect(productTemperatureRequirementMet("non_conforme", -20)).toBe(true);
    expect(productTemperatureRequirementMet("non_conforme", 0)).toBe(true);
  });

  it("n'exige pas de température des produits pour un relevé conforme ou indéterminé", () => {
    expect(productTemperatureRequirementMet("conforme", null)).toBe(true);
    expect(productTemperatureRequirementMet("", null)).toBe(true);
    expect(productTemperatureRequirementMet(null, null)).toBe(true);
  });
});
