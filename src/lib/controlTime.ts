import moment from "moment-timezone";

/** Bundled timezone rules avoid outdated browser/OS Morocco rules. */
export const CONTROL_TIME_ZONE = "Africa/Casablanca";

export function controlTimeParts(now = new Date()) {
  const local = moment(now).tz(CONTROL_TIME_ZONE);
  return { date: local.format("YYYY-MM-DD"), hour: local.hour(), minute: local.minute() };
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
  return moment(date).tz(CONTROL_TIME_ZONE).format(seconds ? "HH:mm:ss" : "HH:mm");
}

/** Compare civil minutes: midnight slots belong to the next service day. */
export function controlSlotOverdue(serviceDate: string, hour: number, minute: number, now = new Date()) {
  const current = controlTimeParts(now);
  const targetDate = hour < 5 ? shiftControlDate(serviceDate, 1) : serviceDate;
  const civilMinutes = (date: string, h: number, m: number) => Date.parse(`${date}T00:00:00Z`) / 60000 + h * 60 + m;
  return civilMinutes(current.date, current.hour, current.minute) >= civilMinutes(targetDate, hour, minute) + 30;
}