import { describe, expect, it } from "vitest";
import { DEFAULT_FRIDGE_SLOTS, pickCurrentSlot, sortSlots } from "@/lib/fridgeSlots";

describe("créneaux de température personnalisés", () => {
  it("accepte un nouveau créneau 12h30 en plus des créneaux existants", () => {
    const slots = sortSlots([
      ...DEFAULT_FRIDGE_SLOTS,
      { label: "12h30", hour: 12, minute: 30, sort_order: 4 },
    ]);

    expect(slots.map((slot) => slot.label)).toEqual(["07h", "12h30", "16h", "00h"]);
    expect(pickCurrentSlot(slots, new Date("2026-12-04T12:00:00Z"))).toBe("12h30");
  });
});
