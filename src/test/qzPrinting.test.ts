import { beforeEach, describe, expect, it, vi } from "vitest";
const mock = vi.hoisted(() => ({ active: false, connect: vi.fn(), disconnect: vi.fn(), find: vi.fn(), create: vi.fn(), print: vi.fn(), cert: vi.fn() }));
vi.mock("qz-tray", () => ({ security: { setCertificatePromise: mock.cert }, websocket: { isActive: () => mock.active, connect: mock.connect, disconnect: mock.disconnect }, printers: { find: mock.find }, configs: { create: mock.create }, print: mock.print }));
import { connectQz, printQzLabel } from "@/lib/qzPrinting";
import { defaultLabelTemplate } from "@/lib/labelPrinting";
const fields = { nom: "Crêpe", production: "2026-11-30", dlc: "2026-12-01", lot: "LOT30", ingredients: "Farine", allergenes: "Gluten" };
beforeEach(() => { vi.clearAllMocks(); mock.active = false; mock.connect.mockImplementation(async () => { mock.active = true; }); mock.find.mockResolvedValue(["Datamax-O'Neil I-4208"]); mock.create.mockReturnValue({ printer: "Datamax" }); mock.print.mockResolvedValue(null); });
describe("Connexion et envoi QZ Tray", () => {
  it("connecte localhost en mode sécurisé et liste les imprimantes", async () => {
    expect(await connectQz()).toEqual(["Datamax-O'Neil I-4208"]);
    expect(mock.connect).toHaveBeenCalledWith({ host: "localhost", usingSecure: true, retries: 1, delay: 1 });
  });
  it("envoie trois copies sans imposer dimensions ni marges", async () => {
    mock.active = true;
    await printQzLabel("Datamax-O'Neil I-4208", fields, 3, defaultLabelTemplate, "html");
    expect(mock.create).toHaveBeenCalledWith("Datamax-O'Neil I-4208", { copies: 3, jobName: "Étiquette — Crêpe" });
    expect(mock.print).toHaveBeenCalledWith({ printer: "Datamax" }, [expect.objectContaining({ type: "pixel", format: "html", flavor: "plain", data: expect.stringContaining("LOT30") })]);
  });
  it("n’envoie rien sans connexion locale", async () => {
    await expect(printQzLabel("Datamax", fields, 1, defaultLabelTemplate, "html")).rejects.toThrow("déconnecté");
    expect(mock.print).not.toHaveBeenCalled();
  });
  it("remonte le refus d’impression sans nouvel envoi automatique", async () => {
    mock.active = true; mock.print.mockRejectedValue(new Error("Request denied"));
    await expect(printQzLabel("Datamax", fields, 1, defaultLabelTemplate, "html")).rejects.toThrow("Request denied");
    expect(mock.print).toHaveBeenCalledTimes(1);
  });
});