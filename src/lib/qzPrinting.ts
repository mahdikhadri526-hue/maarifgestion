import * as qz from "qz-tray";
import { supabase } from "@/lib/db";
import { applyLabelLayout, type LabelLayout } from "@/lib/labelLayout";
import { renderLabelTemplate, validateLabel, type LabelFields, type LabelMode } from "@/lib/labelPrinting";

export const QZ_ANDROID_HOST = "192.168.110.22";
export const QZ_ANDROID_SECURE_PORT = 8181;

let connecting: Promise<void> | null = null;
// Signed mode: the public certificate and SHA-512 signatures come from the qz-sign function,
// so the private key never reaches the browser. Without a configured certificate it falls back to unsigned prompts.
let certificatePromise: Promise<string> | null = null;
export function loadQzCertificate(): Promise<string> {
  if (!certificatePromise) {
    certificatePromise = supabase.functions.invoke("qz-sign", { body: { action: "certificate" } })
      .then(({ data, error }) => (error ? "" : (data?.certificate as string | null) ?? ""))
      .catch(() => "");
  }
  return certificatePromise;
}
export async function signQzRequest(toSign: string): Promise<string> {
  if (!(await loadQzCertificate())) return "";
  const { data, error } = await supabase.functions.invoke("qz-sign", { body: { action: "sign", toSign } });
  if (error || !data?.signature) throw new Error("Signature QZ Tray impossible. Vérifiez le certificat configuré.");
  return data.signature as string;
}
qz.security.setCertificatePromise((resolve, reject) => { loadQzCertificate().then(resolve, reject); });
qz.security.setSignatureAlgorithm?.("SHA512");
qz.security.setSignaturePromise?.(toSign => (resolve, reject) => { signQzRequest(toSign).then(resolve, reject); });

export const isQzConnected = () => qz.websocket.isActive();
export const isAndroidDevice = (userAgent = globalThis.navigator?.userAgent ?? "") => /Android/i.test(userAgent);

export function qzConnectionOptions(userAgent?: string): qz.ConnectOptions {
  if (isAndroidDevice(userAgent)) {
    return {
      host: QZ_ANDROID_HOST,
      port: { secure: [QZ_ANDROID_SECURE_PORT] },
      usingSecure: true,
      retries: 1,
      delay: 1,
    };
  }
  // Keep the existing Windows PC connection byte-for-byte equivalent.
  return { host: "localhost", usingSecure: true, retries: 1, delay: 1 };
}

export function qzConnectionError(error: unknown, userAgent?: string): string {
  const detail = error instanceof Error ? error.message : String(error);
  if (!isAndroidDevice(userAgent)) return detail;
  return `${detail} Vérifiez le Wi-Fi, le certificat root-ca.crt installé sur Android, le port 8181 du PC et l’autorisation QZ Tray.`;
}

export async function connectQz(): Promise<string[]> {
  if (!qz.websocket.isActive()) {
    if (!connecting) connecting = qz.websocket.connect(qzConnectionOptions()).finally(() => { connecting = null; });
    await connecting;
  }
  const printers = await qz.printers.find();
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
  const rendered = renderLabelTemplate(template, fields, mode);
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
