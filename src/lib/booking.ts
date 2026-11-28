// Booking configuration and rolling buffer availability logic

export const MIDDAY_SLOTS = ["12:20 – 12:50"] as const;

export const EVENING_SLOTS = [
  "17:50 – 18:20",
  "18:30 – 19:00",
  "19:10 – 19:40",
  "19:50 – 20:20",
  "20:30 – 21:00",
] as const;

export const ALL_SLOTS = [...MIDDAY_SLOTS, ...EVENING_SLOTS];

// Constant 72-hour rolling buffer requirement (in milliseconds)
export const BUFFER_72H_MS = 72 * 60 * 60 * 1000;

export function parseSlotHourMinute(slotStr: string): { hours: number; minutes: number } {
  const match = slotStr.match(/^(\d{1,2}):(\d{2})/);
  if (match) {
    return { hours: parseInt(match[1], 10), minutes: parseInt(match[2], 10) };
  }
  return { hours: 12, minutes: 0 };
}

/**
 * Computes the UTC timestamp for a slot on the given date in GMT+1 (UTC+1).
 * GMT+1 is 1 hour ahead of UTC (UTC = GMT+1 hour - 1).
 */
export function getSlotTimestampGMT1(date: Date, slotStr: string): number {
  const { hours, minutes } = parseSlotHourMinute(slotStr);
  const y = date.getFullYear();
  const m = date.getMonth();
  const d = date.getDate();
  return Date.UTC(y, m, d, hours - 1, minutes, 0);
}

/**
 * Returns true if a slot on `date` is at least 72 hours in the future compared to `nowMs`.
 */
export function isSlotAvailable(date: Date, slotStr: string, nowMs = Date.now()): boolean {
  return getSlotTimestampGMT1(date, slotStr) >= nowMs + BUFFER_72H_MS;
}

/**
 * Generates the next `count` available days starting after the 72h buffer.
 */
export function getAvailableBookingDays(count = 7, nowMs = Date.now()): Date[] {
  const out: Date[] = [];
  const d = new Date(nowMs);
  d.setHours(0, 0, 0, 0);

  let attempts = 0;
  while (out.length < count && attempts < 30) {
    attempts++;
    d.setDate(d.getDate() + 1);
    const candidate = new Date(d);
    const hasSlot = ALL_SLOTS.some((s) => isSlotAvailable(candidate, s, nowMs));
    if (hasSlot) {
      out.push(candidate);
    }
  }
  return out;
}
