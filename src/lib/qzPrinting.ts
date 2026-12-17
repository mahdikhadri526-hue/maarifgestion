import * as qz from "qz-tray";
import { applyLabelLayout, type LabelLayout } from "@/lib/labelLayout";
import { renderLabelTemplate, validateLabel, type LabelFields, type LabelMode } from "@/lib/labelPrinting";

// Adresse du PC Windows où QZ Tray et l'imprimante Datamax-O'Neil I-4208 sont installés.
export const QZ_PC_HOST = "192.168.110.24";
export const QZ_SECURE_PORT = 8181;

let connecting: Promise<void> | null = null;
// Unsigned mode: QZ Tray shows its own confirmation dialog. No certificate and no private key are used.

export const isQzConnected = () => qz.websocket.isActive();
export const isAndroidDevice = (userAgent = globalThis.navigator?.userAgent ?? "") => /Android/i.test(userAgent);

// Ordre de connexion demandé : d'abord localhost avec qz.websocket.connect() sans argument,
// puis, seulement si cette première tentative échoue, l'adresse du PC Windows en WebSocket sécurisé.
// `undefined` note la tentative sans argument (localhost, réglages par défaut de QZ Tray).
export function qzConnectionAttempts(): Array<qz.ConnectOptions | undefined> {
  return [
    undefined,
    { host: QZ_PC_HOST, port: { secure: [QZ_SECURE_PORT] }, usingSecure: true, retries: 1, delay: 1 },
  ];
}

export function qzConnectionError(error: unknown, userAgent?: string): string {
  const detail = error instanceof Error ? error.message : String(error);
  if (!isAndroidDevice(userAgent)) return detail;
  return `${detail} Vérifiez le Wi-Fi, le certificat root-ca.crt installé sur Android, le port ${QZ_SECURE_PORT} du PC et l’autorisation QZ Tray.`;
}

// Tente les adresses dans l'ordre et s'arrête à la première réussite ; la dernière erreur est remontée sinon.
async function connectWithFallback(): Promise<void> {
  let lastError: unknown;
  for (const options of qzConnectionAttempts()) {
    try {
      if (options === undefined) await qz.websocket.connect();
      else await qz.websocket.connect(options);
      return;
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}

export async function connectQz(): Promise<string[]> {
  if (!qz.websocket.isActive()) {
    if (!connecting) connecting = connectWithFallback().finally(() => { connecting = null; });
    await connecting;
  }
  const printers = await qz.printers.find();
  return typeof printers === "string" ? [printers] : printers;
}

export async function disconnectQz(): Promise<void> {
  if (qz.websocket.isActive()) await qz.websocket.disconnect();
}

// Pause entre deux étiquettes : chaque étiquette part seule, puis l'imprimante a le temps de se repositionner.
export const LABEL_PAUSE_MS = 3000;
let lastLabelSentAt = 0;
const wait = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));

export async function printQzLabel(printer: string, fields: LabelFields, quantity: number, template: string, mode: LabelMode, layout?: LabelLayout, pauseMs = LABEL_PAUSE_MS): Promise<void> {
  const error = validateLabel(fields, quantity);
  if (error) throw new Error(error);
  if (!printer.trim()) throw new Error("Sélectionnez une imprimante.");
  if (!qz.websocket.isActive()) throw new Error("QZ Tray est déconnecté. Reconnectez-le avant d’imprimer.");
  const rendered = renderLabelTemplate(template, fields, mode, mode === "html");
  // Layout only applies to HTML when the user saved settings; DPL commands stay untouched.
  const useLayout = mode === "html" && !!layout;
  const content = useLayout ? applyLabelLayout(rendered, layout!) : rendered;
  const jobName = `Étiquette — ${fields.nom}`;
  // Force le format papier enregistré : sinon le pilote peut garder une autre hauteur et décaler chaque copie.
  const options = useLayout
    ? { copies: 1, jobName, size: { width: layout!.width, height: layout!.height, custom: true } as qz.Size, units: "mm", margins: 0, scaleContent: false }
    : { copies: 1, jobName };
  // Les commandes DPL restent identiques : seul l'envoi est fait étiquette par étiquette.
  const data: qz.PrintData = mode === "dpl"
    ? { type: "raw", format: "command", flavor: "plain", data: content }
    : { type: "pixel", format: "html", flavor: "plain", data: content };
  // Une étiquette par envoi, avec une pause depuis la précédente (y compris celle d'un autre produit).
  for (let copy = 0; copy < quantity; copy++) {
    const remaining = lastLabelSentAt + pauseMs - Date.now();
    if (remaining > 0) await wait(remaining);
    await qz.print(qz.configs.create(printer, options as qz.PrinterOptions), [data]);
    lastLabelSentAt = Date.now();
  }
}
