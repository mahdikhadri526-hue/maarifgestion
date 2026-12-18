import { describe, expect, it, vi } from "vitest";
import { nextPunchType, punchOrderForStaff, workedHours, type AttendancePunch } from "@/lib/attendanceData";
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

describe("Pointage managers et direction", () => {
  it.each(["manager", "direction"])("passe directement de l’entrée à la sortie pour %s", (level) => {
    expect(punchOrderForStaff(level)).toEqual(["entree", "sortie"]);
    expect(nextPunchType([], level)).toBe("entree");
    expect(nextPunchType(["entree"], level)).toBe("sortie");
    expect(nextPunchType(["entree", "sortie"], level)).toBeNull();
    const punches = [["entree", "08:00"], ["pause", "12:00"], ["retour", "13:00"], ["sortie", "18:00"]].map(([punch_type, time]) => ({ punch_type, punched_at: `2026-12-18T${time}:00` })) as AttendancePunch[];
    expect(workedHours(punches, level)).toBe(10);
  });
  it("conserve les quatre étapes des agents", () => {
    expect(punchOrderForStaff("agent")).toEqual(["entree", "pause", "retour", "sortie"]);
    expect(nextPunchType(["entree"], "agent")).toBe("pause");
  });
});