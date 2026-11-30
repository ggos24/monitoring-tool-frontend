/**
 * Calendar-month windows for Dashboards → Monthly report.
 *
 * A finished month is compared with the whole month before it. The current
 * month runs through today and is compared with the same number of days
 * from the start of the month before, so the two sides stay equal in length.
 */
import { formatDayLabel, type DateWindow } from "./period.ts";

/** "2026-11" for a `YYYY-MM-DD` day. */
export function monthOf(day: string): string {
  return day.slice(0, 7);
}

/** Month `delta` months away from `ym` ("2026-01", -1 → "2025-12"). */
export function shiftMonth(ym: string, delta: number): string {
  const [y, m] = ym.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return d.toISOString().slice(0, 7);
}

/** Number of days in a `YYYY-MM` month. */
export function daysInMonth(ym: string): number {
  const [y, m] = ym.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/** "November 2026". */
export function monthLabel(ym: string): string {
  const [y, m] = ym.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

const day = (ym: string, n: number) => `${ym}-${String(n).padStart(2, "0")}`;

/** The window of a month as seen on `today` (UTC `YYYY-MM-DD`). */
export function monthWindow(ym: string, today: string): DateWindow & { complete: boolean } {
  const total = daysInMonth(ym);
  const current = monthOf(today) === ym;
  const days = current ? Math.min(total, Number(today.slice(8, 10))) : total;
  const complete = days === total;
  const prev = shiftMonth(ym, -1);
  const prevDays = complete ? daysInMonth(prev) : Math.min(days, daysInMonth(prev));
  const to = day(ym, days);
  const prevTo = day(prev, prevDays);
  return {
    from: `${day(ym, 1)}T00:00:00.000Z`,
    to: `${to}T23:59:59.999Z`,
    prevFrom: `${day(prev, 1)}T00:00:00.000Z`,
    prevTo: `${prevTo}T23:59:59.999Z`,
    days,
    granularity: "day",
    label: complete ? monthLabel(ym) : `${formatDayLabel(day(ym, 1))} – ${formatDayLabel(to)}`,
    prevLabel: complete
      ? monthLabel(prev)
      : `${formatDayLabel(day(prev, 1))} – ${formatDayLabel(prevTo)}`,
    complete,
  };
}
