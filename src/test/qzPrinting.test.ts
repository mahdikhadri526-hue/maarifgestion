import { beforeEach, describe, expect, it, vi } from "vitest";
const mock = vi.hoisted(() => ({
  active: false,
  connect: vi.fn(),
  disconnect: vi.fn(),
  find: vi.fn(),
  create: vi.fn(),
  print: vi.fn(),
  certCalled: false,
  sigAlgCalled: false,
  sigPromCalled: false,
}));
vi.mock("qz-tray", () => ({
  security: {
    setCertificatePromise: () => { mock.certCalled = true; },
    setSignatureAlgorithm: () => { mock.sigAlgCalled = true; },
    setSignaturePromise: () => { mock.sigPromCalled = true; },
  },
  websocket: { isActive: () => mock.active, connect: mock.connect, disconnect: mock.disconnect },
  printers: { find: mock.find },
  configs: { create: mock.create },
  print: mock.print,
}));
import { connectQz, printQzLabel, qzConnectionError, qzConnectionOptions } from "@/lib/qzPrinting";
import { defaultLabelTemplate } from "@/lib/labelPrinting";
const fields = { nom: "Crêpe", production: "2026-11-30", dlc: "2026-12-01", lot: "LOT30", ingredients: "Farine", allergenes: "Gluten", lignes: "" };
beforeEach(() => { vi.clearAllMocks(); mock.active = false; mock.connect.mockImplementation(async () => { mock.active = true; }); mock.find.mockResolvedValue(["Datamax-O'Neil I-4208"]); mock.create.mockReturnValue({ printer: "Datamax" }); mock.print.mockResolvedValue(null); });
describe("Connexion et envoi QZ Tray", () => {
  it("n’enregistre ni certificat ni signature auprès de QZ Tray", async () => {
    await import("@/lib/qzPrinting");
    expect(mock.certCalled).toBe(false);
    expect(mock.sigAlgCalled).toBe(false);
    expect(mock.sigPromCalled).toBe(false);
  });
  it("connecte le PC Windows à l’adresse du PC, jamais à localhost", async () => {
    expect(await connectQz()).toEqual(["Datamax-O'Neil I-4208"]);
    expect(mock.connect).toHaveBeenCalledWith({ host: "192.168.110.23", port: { secure: [8181] }, usingSecure: true, retries: 1, delay: 1 });
  });
  it("utilise le même PC Windows sécurisé sur Android", () => {
    expect(qzConnectionOptions("Mozilla/5.0 (Linux; Android 15; Pixel 9) Chrome/131.0")).toEqual({
      host: "192.168.110.23",
      port: { secure: [8181] },
      usingSecure: true,
      retries: 1,
      delay: 1,
    });
  });
  it("ne bascule jamais vers localhost ou une connexion non sécurisée", () => {
    const options = qzConnectionOptions("Android");
    expect(options.host).toBe("192.168.110.23");
    expect(options.host).not.toBe("localhost");
    expect(options.usingSecure).toBe(true);
    expect(options.port).toEqual({ secure: [8181] });
    expect(options.port).not.toHaveProperty("insecure");
    expect(qzConnectionOptions("Windows").host).toBe("192.168.110.23");
  });
  it("explique les contrôles Android sans masquer l’erreur QZ Tray", () => {
    expect(qzConnectionError(new Error("Connection refused"), "Android")).toContain("Connection refused");
    expect(qzConnectionError(new Error("Connection refused"), "Android")).toContain("root-ca.crt");
    expect(qzConnectionError(new Error("Connection refused"), "Windows")).toBe("Connection refused");
  });
  it("envoie trois copies sans imposer dimensions ni marges", async () => {
    mock.active = true;
    await printQzLabel("Datamax-O'Neil I-4208", fields, 3, defaultLabelTemplate, "html");
    expect(mock.create).toHaveBeenCalledWith("Datamax-O'Neil I-4208", { copies: 3, jobName: "Étiquette — Crêpe" });
    expect(mock.print).toHaveBeenCalledWith({ printer: "Datamax" }, [expect.objectContaining({ type: "pixel", format: "html", flavor: "plain", data: expect.stringContaining("LOT30") })]);
  });
  it("n’envoie rien sans connexion", async () => {
    await expect(printQzLabel("Datamax", fields, 1, defaultLabelTemplate, "html")).rejects.toThrow("déconnecté");
    expect(mock.print).not.toHaveBeenCalled();
  });
  it("remonte le refus d’impression sans nouvel envoi automatique", async () => {
    mock.active = true; mock.print.mockRejectedValue(new Error("Request denied"));
    await expect(printQzLabel("Datamax", fields, 1, defaultLabelTemplate, "html")).rejects.toThrow("Request denied");
    expect(mock.print).toHaveBeenCalledTimes(1);
  });
});
