export function stockCurrentDay(now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en", { timeZone: "Africa/Casablanca", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
  const part = (type: string) => parts.find(p => p.type === type)!.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}

export function canEditStockDate(mode: string, day: string, isAdmin: boolean, now = new Date()): boolean {
  return isAdmin || (mode === "day" && day === stockCurrentDay(now));
}

export function canEditPiecesPerKg(isAdmin: boolean, canEditStock: boolean): boolean {
  return isAdmin && canEditStock;
}