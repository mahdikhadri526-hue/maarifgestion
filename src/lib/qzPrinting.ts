import * as qz from "qz-tray";
import { applyLabelLayout, type LabelLayout } from "@/lib/labelLayout";
import { renderLabelTemplate, validateLabel, type LabelFields, type LabelMode } from "@/lib/labelPrinting";

// Adresse du PC Windows où QZ Tray et l'imprimante Datamax-O'Neil I-4208 sont installés.
export const QZ_PC_HOST = "192.168.110.23";
export const QZ_SECURE_PORT = 8181;

let connecting: Promise<void> | null = null;
// Unsigned mode: QZ Tray shows its own confirmation dialog. No certificate and no private key are used.

export const isQzConnected = () => qz.websocket.isActive();
export const isAndroidDevice = (userAgent = globalThis.navigator?.userAgent ?? "") => /Android/i.test(userAgent);

// La connexion vise toujours le PC Windows par son adresse, jamais localhost, en WebSocket sécurisé.
export function qzConnectionOptions(userAgent?: string): qz.ConnectOptions {
  return {
    host: QZ_PC_HOST,
    port: { secure: [QZ_SECURE_PORT] },
    usingSecure: true,
    retries: 1,
    delay: 1,
  };
}

export function qzConnectionError(error: unknown, userAgent?: string): string {
  const detail = error instanceof Error ? error.message : String(error);
  if (!isAndroidDevice(userAgent)) return detail;
  return `${detail} Vérifiez le Wi-Fi, le certificat root-ca.crt installé sur Android, le port ${QZ_SECURE_PORT} du PC et l’autorisation QZ Tray.`;
}

export const QZ_TIMEOUT_MS = 20000;
function withTimeout<T>(promise: Promise<T>, message: string, ms = QZ_TIMEOUT_MS): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(message)), ms);
    promise.then(value => { clearTimeout(timer); resolve(value); }, error => { clearTimeout(timer); reject(error); });
  });
}

// Une connexion sans réponse ne doit jamais bloquer la fenêtre : délai maximal puis message d'erreur.
export async function connectQz(): Promise<string[]> {
  if (!qz.websocket.isActive()) {
    if (!connecting) connecting = qz.websocket.connect(qzConnectionOptions()).finally(() => { connecting = null; });
    try {
      await withTimeout(connecting, `QZ Tray ne répond pas (PC ${QZ_PC_HOST}). Vérifiez qu’il est ouvert, cliquez sur « Allow » dans QZ Tray, puis réessayez.`);
    } catch (error) {
      connecting = null;
      if (!qz.websocket.isActive()) { try { await qz.websocket.disconnect(); } catch { /* déjà fermé */ } }
      throw error;
    }
  }
  const printers = await withTimeout(Promise.resolve(qz.printers.find()), "QZ Tray n’a pas renvoyé la liste des imprimantes. Acceptez la demande dans QZ Tray puis réessayez.");
  return typeof printers === "string" ? [printers] : printers;
}

export async function disconnectQz(): Promise<void> {
  if (qz.websocket.isActive()) await qz.websocket.disconnect();
}

export async function printQzLabel(printer: string, fields: LabelFields, quantity: number, template: string, mode: LabelMode, layout?: LabelLayout): Promise<void> {
  const error = validateLabel(fields, quantity);
  if (error) throw new Error(error);
  if (!printer.trim()) throw new Error("Sélectionnez une imprimante.");
  if (!qz.websocket.isActive()) throw new Error("QZ Tray est déconnecté. Reconnectez-le avant d’imprimer.");
  const rendered = renderLabelTemplate(template, fields, mode, mode === "html");
  // Layout only applies to HTML when the user saved settings; DPL commands stay untouched.
  const useLayout = mode === "html" && !!layout;
  const content = useLayout ? applyLabelLayout(rendered, layout!) : rendered;
  const config = qz.configs.create(printer, useLayout
    ? { copies: quantity, jobName: `Étiquette — ${fields.nom}`, size: { width: layout!.width, height: layout!.height }, units: "mm", margins: 0, scaleContent: false }
    : { copies: quantity, jobName: `Étiquette — ${fields.nom}` });
  const data: qz.PrintData = mode === "dpl"
    ? { type: "raw", format: "command", flavor: "plain", data: content }
    : { type: "pixel", format: "html", flavor: "plain", data: content };
  await qz.print(config, [data]);
}
