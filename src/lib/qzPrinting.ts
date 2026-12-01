import * as qz from "qz-tray";
import { renderLabelTemplate, validateLabel, type LabelFields, type LabelMode } from "@/lib/labelPrinting";

let connecting: Promise<void> | null = null;
// Unsigned mode keeps QZ Tray's local approval prompts; no private key is shipped to the browser.
qz.security.setCertificatePromise(resolve => resolve(""));

export const isQzConnected = () => qz.websocket.isActive();

export async function connectQz(): Promise<string[]> {
  if (!qz.websocket.isActive()) {
    if (!connecting) connecting = qz.websocket.connect({ host: "localhost", usingSecure: true, retries: 1, delay: 1 }).finally(() => { connecting = null; });
    await connecting;
  }
  const printers = await qz.printers.find();
  return typeof printers === "string" ? [printers] : printers;
}

export async function disconnectQz(): Promise<void> {
  if (qz.websocket.isActive()) await qz.websocket.disconnect();
}

export async function printQzLabel(printer: string, fields: LabelFields, quantity: number, template: string, mode: LabelMode): Promise<void> {
  const error = validateLabel(fields, quantity);
  if (error) throw new Error(error);
  if (!printer.trim()) throw new Error("Sélectionnez une imprimante.");
  if (!qz.websocket.isActive()) throw new Error("QZ Tray est déconnecté. Reconnectez-le avant d’imprimer.");
  const content = renderLabelTemplate(template, fields, mode);
  // No size, margins, coordinates or density are imposed here.
  const config = qz.configs.create(printer, { copies: quantity, jobName: `Étiquette — ${fields.nom}` });
  const data: qz.PrintData = mode === "dpl"
    ? { type: "raw", format: "command", flavor: "plain", data: content }
    : { type: "pixel", format: "html", flavor: "plain", data: content };
  await qz.print(config, [data]);
}