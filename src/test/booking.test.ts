import { describe, it, expect } from "vitest";
import {
  MIDDAY_SLOTS,
  EVENING_SLOTS,
  ALL_SLOTS,
  BUFFER_72H_MS,
  parseSlotHourMinute,
  getSlotTimestampGMT1,
  isSlotAvailable,
  getAvailableBookingDays,
} from "@/lib/booking";

describe("Booking Calendar & 72h Rolling Buffer", () => {
  it("defines the exact time slots requested by the client", () => {
    expect(MIDDAY_SLOTS).toEqual(["12:20 – 12:50"]);
    expect(EVENING_SLOTS).toEqual([
      "17:50 – 18:20",
      "18:30 – 19:00",
      "19:10 – 19:40",
      "19:50 – 20:20",
      "20:30 – 21:00",
    ]);
    expect(ALL_SLOTS.length).toBe(6);
  });

  it("parses slot start hours and minutes accurately", () => {
    expect(parseSlotHourMinute("12:20 – 12:50")).toEqual({ hours: 12, minutes: 20 });
    expect(parseSlotHourMinute("17:50 – 18:20")).toEqual({ hours: 17, minutes: 50 });
    expect(parseSlotHourMinute("20:30 – 21:00")).toEqual({ hours: 20, minutes: 30 });
  });

  it("calculates correct GMT+1 (UTC+1) timestamp", () => {
    // 2026-12-01 at 12:20 in GMT+1 is 11:20 UTC
    const date = new Date(2026, 11, 1);
    const ts = getSlotTimestampGMT1(date, "12:20 – 12:50");
    const expectedUtc = Date.UTC(2026, 11, 1, 11, 20, 0);
    expect(ts).toBe(expectedUtc);
  });

  it("enforces the 72-hour rolling buffer strictly", () => {
    // Reference moment: Nov 28, 2026 at 18:45 UTC (= 19:45 GMT+1)
    const fixedNow = Date.UTC(2026, 10, 28, 18, 45, 0);

    // Exactly 72h later is Dec 1, 2026 at 18:45 UTC (= 19:45 GMT+1)
    const testDateDec1 = new Date(2026, 11, 1);

    // 12:20 GMT+1 is 11:20 UTC (only ~64.5h away) -> MUST be unavailable
    expect(isSlotAvailable(testDateDec1, "12:20 – 12:50", fixedNow)).toBe(false);

    // 17:50 GMT+1 is 16:50 UTC (only ~70h away) -> MUST be unavailable
    expect(isSlotAvailable(testDateDec1, "17:50 – 18:20", fixedNow)).toBe(false);

    // 19:10 GMT+1 is 18:10 UTC (only ~71.4h away) -> MUST be unavailable
    expect(isSlotAvailable(testDateDec1, "19:10 – 19:40", fixedNow)).toBe(false);

    // 19:50 GMT+1 is 18:50 UTC (> 72h away by 5 minutes!) -> MUST be available
    expect(isSlotAvailable(testDateDec1, "19:50 – 20:20", fixedNow)).toBe(true);

    // 20:30 GMT+1 is 19:30 UTC (> 72h away) -> MUST be available
    expect(isSlotAvailable(testDateDec1, "20:30 – 21:00", fixedNow)).toBe(true);

    // All slots on Dec 2, 2026 (> 80h away) -> MUST be available
    const testDateDec2 = new Date(2026, 11, 2);
    ALL_SLOTS.forEach((slot) => {
      expect(isSlotAvailable(testDateDec2, slot, fixedNow)).toBe(true);
    });
  });

  it("generates 7 consecutive available days excluding days inside the 72h blackout", () => {
    const fixedNow = Date.UTC(2026, 10, 28, 18, 45, 0); // Saturday evening
    const days = getAvailableBookingDays(7, fixedNow);

    expect(days.length).toBe(7);
    // First available day must be Dec 1 (since it has slots past 19:45 GMT+1)
    expect(days[0].getDate()).toBe(1);
    expect(days[0].getMonth()).toBe(11); // December
    // Subsequent days are consecutive
    expect(days[1].getDate()).toBe(2);
    expect(days[2].getDate()).toBe(3);
    expect(days[3].getDate()).toBe(4);
    expect(days[4].getDate()).toBe(5);
    expect(days[5].getDate()).toBe(6);
    expect(days[6].getDate()).toBe(7);
  });
});
