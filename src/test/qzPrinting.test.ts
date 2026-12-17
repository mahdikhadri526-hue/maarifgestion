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
import { connectQz, LABEL_PAUSE_MS, printQzLabel, qzConnectionError, qzConnectionAttempts } from "@/lib/qzPrinting";
import { defaultLabelTemplate } from "@/lib/labelPrinting";
const fields = { nom: "Crêpe", production: "2026-11-30", dlc: "2026-12-01", lot: "LOT30", ingredients: "Farine", allergenes: "Gluten", lignes: "" };
const pcOptions = { host: "192.168.110.24", port: { secure: [8181] }, usingSecure: true, retries: 1, delay: 1 };
beforeEach(() => { vi.clearAllMocks(); mock.active = false; mock.connect.mockImplementation(async () => { mock.active = true; }); mock.find.mockResolvedValue(["Datamax-O'Neil I-4208"]); mock.create.mockReturnValue({ printer: "Datamax" }); mock.print.mockResolvedValue(null); });
describe("Connexion et envoi QZ Tray", () => {
  it("n’enregistre ni certificat ni signature auprès de QZ Tray", async () => {
    await import("@/lib/qzPrinting");
    expect(mock.certCalled).toBe(false);
    expect(mock.sigAlgCalled).toBe(false);
    expect(mock.sigPromCalled).toBe(false);
  });
  it("tente localhost en premier et s’arrête là si QZ Tray répond", async () => {
    expect(await connectQz()).toEqual(["Datamax-O'Neil I-4208"]);
    expect(mock.connect).toHaveBeenCalledTimes(1);
    expect(mock.connect.mock.calls[0]).toEqual([]);
  });
  it("essaie l’adresse du PC Windows seulement quand localhost échoue", async () => {
    mock.connect.mockRejectedValueOnce(new Error("Unable to connect to localhost"));
    expect(await connectQz()).toEqual(["Datamax-O'Neil I-4208"]);
    expect(mock.connect).toHaveBeenCalledTimes(2);
    expect(mock.connect.mock.calls[0]).toEqual([]);
    expect(mock.connect.mock.calls[1]).toEqual([pcOptions]);
  });
  it("remonte l’erreur quand localhost et le PC Windows échouent", async () => {
    mock.connect.mockRejectedValue(new Error("Connection refused"));
    await expect(connectQz()).rejects.toThrow("Connection refused");
    expect(mock.connect).toHaveBeenCalledTimes(2);
    expect(mock.connect.mock.calls[1]).toEqual([pcOptions]);
  });
  it("propose localhost puis le PC Windows sécurisé, sans repli non chiffré", () => {
    const attempts = qzConnectionAttempts();
    expect(attempts).toHaveLength(2);
    expect(attempts[0]).toBeUndefined();
    expect(attempts[1]).toEqual(pcOptions);
    expect(attempts[1]).not.toHaveProperty("insecure");
    expect(attempts[1]!.port).not.toHaveProperty("insecure");
  });
  it("explique les contrôles Android sans masquer l’erreur QZ Tray", () => {
    expect(qzConnectionError(new Error("Connection refused"), "Android")).toContain("Connection refused");
    expect(qzConnectionError(new Error("Connection refused"), "Android")).toContain("root-ca.crt");
    expect(qzConnectionError(new Error("Connection refused"), "Windows")).toBe("Connection refused");
  });
  it("envoie trois étiquettes une par une avec une pause entre deux, sans imposer dimensions ni marges", async () => {
    mock.active = true;
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date("2026-12-17T10:00:00Z"));
      const sentAt: number[] = [];
      mock.print.mockImplementation(async () => { sentAt.push(Date.now()); return null; });
      const done = printQzLabel("Datamax-O'Neil I-4208", fields, 3, defaultLabelTemplate, "html");
      await vi.advanceTimersByTimeAsync(LABEL_PAUSE_MS * 3);
      await done;
      expect(mock.print).toHaveBeenCalledTimes(3);
      expect(mock.create).toHaveBeenCalledWith("Datamax-O'Neil I-4208", { copies: 1, jobName: "Étiquette — Crêpe" });
      expect(mock.print).toHaveBeenCalledWith({ printer: "Datamax" }, [expect.objectContaining({ type: "pixel", format: "html", flavor: "plain", data: expect.stringContaining("LOT30") })]);
      expect(sentAt[1] - sentAt[0]).toBeGreaterThanOrEqual(LABEL_PAUSE_MS);
      expect(sentAt[2] - sentAt[1]).toBeGreaterThanOrEqual(LABEL_PAUSE_MS);
    } finally { vi.useRealTimers(); }
  });
  it("envoie aussi le format DPL étiquette par étiquette, commandes inchangées", async () => {
    mock.active = true;
    await printQzLabel("Datamax", fields, 3, "N {{nom}} {{production}} {{dlc}} {{lot}}", "dpl", undefined, 0);
    expect(mock.print).toHaveBeenCalledTimes(3);
    expect(mock.create).toHaveBeenCalledWith("Datamax", { copies: 1, jobName: "Étiquette — Crêpe" });
    expect(mock.print.mock.calls.every(call => call[1][0].type === "raw" && call[1][0].data === mock.print.mock.calls[0][1][0].data)).toBe(true);
  });
  it("n’envoie rien sans connexion", async () => {
    await expect(printQzLabel("Datamax", fields, 1, defaultLabelTemplate, "html")).rejects.toThrow("déconnecté");
    expect(mock.print).not.toHaveBeenCalled();
  });
  it("envoie le même masquage et logo que l’aperçu sans changer l’imprimante", async () => {
    mock.active = true;
    await printQzLabel("Datamax-O'Neil I-4208", fields, 1, defaultLabelTemplate, "html", {
      width: 100, height: 60, offsetX: 0, offsetY: 0, fontSize: 10,
      marginTop: 2, marginRight: 2, marginBottom: 2, marginLeft: 2, lineSpacing: 1, scale: 100,
      showDlc: false, showLot: false, logoDataUrl: "data:image/png;base64,YWJj", logoWidth: 20,
    }, 0);
    const content = mock.print.mock.calls[0][1][0].data;
    expect(content).not.toContain("DLC :");
    expect(content).not.toContain("Lot :");
    expect(content).toContain('alt="Logo de l’étiquette"');
    expect(content).toContain("data:image/png;base64,YWJj");
    expect(mock.create).toHaveBeenCalledWith("Datamax-O'Neil I-4208", {
      copies: 1,
      jobName: "Étiquette — Crêpe",
      size: { width: 100, height: 60, custom: true },
      units: "mm",
      margins: 0,
      scaleContent: false,
    });
  });
  it("remonte le refus d’impression sans nouvel envoi automatique", async () => {
    mock.active = true; mock.print.mockRejectedValue(new Error("Request denied"));
    await expect(printQzLabel("Datamax", fields, 1, defaultLabelTemplate, "html")).rejects.toThrow("Request denied");
    expect(mock.print).toHaveBeenCalledTimes(1);
  });
});
