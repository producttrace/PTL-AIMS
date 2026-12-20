/*
 * Display formatting shared by server and client components.
 */

/** A calendar date stored without a time (e.g. acquisition date), shown as 14 Mar 2025. */
export function formatCalendarDate(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(
    new Date(Date.UTC(y, m - 1, d)),
  );
}

const numberFormat = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 2 });

export function formatNumber(value: number): string {
  return numberFormat.format(value);
}

/** An amount in Kenya shillings, such as KES 8,500. */
export function formatKes(value: number): string {
  return `KES ${formatNumber(value)}`;
}
