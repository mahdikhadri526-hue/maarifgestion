/** Control times are Morocco civil times, never the device's timezone. */
export const CONTROL_TIME_ZONE = "Africa/Casablanca";

export function controlTimeParts(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: CONTROL_TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(now);
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)!.value;
  return { date: `${get("year")}-${get("month")}-${get("day")}`, hour: Number(get("hour")), minute: Number(get("minute")) };
}

export function shiftControlDate(date: string, days: number) {
  const ref = new Date(`${date}T12:00:00Z`);
  ref.setUTCDate(ref.getUTCDate() + days);
  return ref.toISOString().slice(0, 10);
}

export function controlDate(now = new Date(), startsAt = 0) {
  const { date, hour } = controlTimeParts(now);
  return hour < startsAt ? shiftControlDate(date, -1) : date;
}

export function formatControlTime(ts?: string | null, seconds = false) {
  if (!ts) return "";
  const date = new Date(ts);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("fr-FR", {
    timeZone: CONTROL_TIME_ZONE, hour: "2-digit", minute: "2-digit",
    ...(seconds ? { second: "2-digit" as const } : {}), hourCycle: "h23",
  }).format(date);
}

/** Compare civil minutes: midnight slots belong to the next service day. */
export function controlSlotOverdue(serviceDate: string, hour: number, minute: number, now = new Date()) {
  const current = controlTimeParts(now);
  const targetDate = hour < 5 ? shiftControlDate(serviceDate, 1) : serviceDate;
  const civilMinutes = (date: string, h: number, m: number) => Date.parse(`${date}T00:00:00Z`) / 60000 + h * 60 + m;
  return civilMinutes(current.date, current.hour, current.minute) >= civilMinutes(targetDate, hour, minute) + 30;
}