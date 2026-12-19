import { describe, expect, it } from "vitest";
import {
  ANNUAL_OVERTIME_CAP_HOURS,
  computeBalance,
  computeDay,
  computeOvertimeCounters,
  formatHours,
  isPlannedWorkDay,
  missingWeeklyRest,
  reportDayCounts,
} from "@/lib/hrCompute";
import type { AttendancePunch } from "@/lib/attendanceData";

const punch = (type: string, at: string): AttendancePunch =>
  ({
    id: at,
    pdv_id: "p1",
    agent_id: "a1",
    agent_name: "Agent",
    punch_type: type,
    punched_at: at,
    punch_date: at.slice(0, 10),
    match_score: null,
    method: "face",
    device_label: null,
  }) as AttendancePunch;

describe("nombre de jours dans les détails RH", () => {
  it("compte une journée de présence une seule fois", () => {
    expect(reportDayCounts({ present: true, absence: false })).toEqual({ workedDays: 1, absenceDays: 0 });
  });
  it("compte une absence reconnue par le rapport", () => {
    expect(reportDayCounts({ present: false, absence: true })).toEqual({ workedDays: 0, absenceDays: 1 });
  });
  it("ne compte ni repos, ni congé, ni journée future sans présence comme absence", () => {
    expect(reportDayCounts({ present: false, absence: false })).toEqual({ workedDays: 0, absenceDays: 0 });
  });
});

describe("journée de travail planifiée", () => {
  it("indique une planification pour un jour de travail", () => {
    expect(isPlannedWorkDay("travail")).toBe(true);
  });

  it.each([null, undefined, "repos", "conge", "recuperation", "maladie"] as const)(
    "n’indique pas une planification pour %s", (dayType) => {
      expect(isPlannedWorkDay(dayType)).toBe(false);
    },
  );
});

describe("durées RH en heures et minutes", () => {
  it("affiche les heures travaillées sans décimales", () => {
    expect(formatHours(8.5)).toBe("08h30");
    expect(formatHours(7.75)).toBe("07h45");
  });

  it("affiche les heures supplémentaires à la minute", () => {
    expect(formatHours(1.25)).toBe("01h15");
    expect(formatHours(0.02)).toBe("00h01");
    expect(formatHours(0)).toBe("00h00");
  });

  it("affiche les durées négatives avec un seul signe moins", () => {
    expect(formatHours(-0.5)).toBe("-00h30");
    expect(formatHours(-1.25)).toBe("-01h15");
    expect(formatHours(-8)).toBe("-08h00");
  });

  it("affiche les totaux sans les limiter à une journée", () => {
    expect(formatHours(48.5)).toBe("48h30");
    expect(formatHours(159.999)).toBe("160h00");
  });
});

describe("computeDay", () => {
  const base = {
    agentId: "a1",
    agentName: "Agent",
    pdvId: "p1",
    schedule: { day_type: "travail" } as any,
  };

  it.each(["manager", "direction"])("ignore pauses et heures supplémentaires pour %s", (staffLevel) => {
    const r = computeDay({
      ...base, staffLevel, date: "2026-12-18",
      punches: [punch("entree", "2026-12-18T08:00:00"), punch("pause", "2026-12-18T12:00:00"), punch("retour", "2026-12-18T13:00:00"), punch("sortie", "2026-12-18T18:00:00")],
    });
    expect(r.workedHours).toBe(10);
    expect(r.overtimeHours).toBe(0);
    expect(r.pauseStart).toBeNull();
    expect(r.pauseEnd).toBeNull();
    expect(r.pauseMinutes).toBe(0);
    expect(r.pauseLateMinutes).toBe(0);
  });

  it("conserve les heures supplémentaires pour les agents", () => {
    const r = computeDay({ ...base, staffLevel: "agent", date: "2026-12-18", punches: [punch("entree", "2026-12-18T08:00:00"), punch("sortie", "2026-12-18T18:00:00")] });
    expect(r.overtimeHours).toBe(2);
  });

  it("rattache un service de nuit à la veille (sortie après minuit)", () => {
    const r = computeDay({
      ...base,
      date: "2026-10-10",
      punches: [punch("entree", "2026-10-10T20:00:00"), punch("sortie", "2026-10-11T04:00:00")],
    });
    expect(r.workedHours).toBe(8);
  });

  it("marque l'absence uniquement pour une journée passée", () => {
    const past = computeDay({ ...base, date: "2026-10-01", punches: [], today: "2026-10-18" });
    expect(past.absence).toBe(true);
    const future = computeDay({ ...base, date: "2026-10-20", punches: [], today: "2026-10-18" });
    expect(future.absence).toBe(false);
    const sameDay = computeDay({ ...base, date: "2026-10-18", punches: [], today: "2026-10-18" });
    expect(sameDay.absence).toBe(false);
  });

  const dayWithPause = (returnTime: string, exitTime = "16:00:00") => computeDay({
    ...base,
    date: "2026-11-06",
    punches: [
      punch("entree", "2026-11-06T08:00:00"),
      punch("pause", "2026-11-06T12:00:00"),
      punch("retour", `2026-11-06T${returnTime}`),
      punch("sortie", `2026-11-06T${exitTime}`),
    ],
  });

  it("compte 7 h 30 de travail effectif et 30 minutes de pause comme 8 heures", () => {
    const r = dayWithPause("12:30:00");
    expect(r.pauseMinutes).toBe(30);
    expect(r.workedHours).toBe(8);
    expect(r.overtimeHours).toBe(0);
  });

  it("déduit uniquement le dépassement des 30 minutes de pause", () => {
    const r = dayWithPause("12:45:00");
    expect(r.workedHours).toBe(7.75);
    expect(r.pauseLateMinutes).toBe(15);
  });

  it("compte une pause de 20 minutes comme 30 minutes incluses dans les 8 heures", () => {
    const r = dayWithPause("12:20:00");
    expect(r.pauseMinutes).toBe(30);
    expect(r.workedHours).toBe(8);
    expect(r.pauseLateMinutes).toBe(0);
    expect(r.overtimeHours).toBe(0);
  });

  it("compte une pause et un retour simultanés comme 30 minutes", () => {
    expect(dayWithPause("12:00:00").pauseMinutes).toBe(30);
  });

  it("n'ajoute pas de pause en l'absence de pointages de pause", () => {
    const r = computeDay({
      ...base,
      date: "2026-11-06",
      punches: [punch("entree", "2026-11-06T08:00:00"), punch("sortie", "2026-11-06T16:00:00")],
    });
    expect(r.pauseMinutes).toBe(0);
    expect(r.workedHours).toBe(8);
  });

  it("calcule les heures supplémentaires au-delà de 8 heures pause incluse", () => {
    const r = dayWithPause("12:30:00", "17:00:00");
    expect(r.workedHours).toBe(9);
    expect(r.overtimeHours).toBe(1);
  });

  it("déduit le retard d'entrée des heures au-delà de 8 heures", () => {
    const r = computeDay({
      ...base, date: "2026-12-18", schedule: { day_type: "travail", start_time: "08:00" } as any,
      punches: [punch("entree", "2026-12-18T08:30:00"), punch("sortie", "2026-12-18T18:00:00")],
    });
    expect(r.workedHours).toBe(9.5);
    expect(r.lateMinutes).toBe(30);
    expect(r.overtimeHours).toBe(1);
  });

  it("déduit les retards du surplus des heures travaillées affichées", () => {
    const r = computeDay({
      ...base, date: "2026-12-18", schedule: { day_type: "travail", start_time: "08:00" } as any,
      punches: [
        punch("entree", "2026-12-18T08:30:00"), punch("pause", "2026-12-18T12:00:00"),
        punch("retour", "2026-12-18T12:45:00"), punch("sortie", "2026-12-18T18:00:00"),
      ],
    });
    expect(r.workedHours).toBe(9.25);
    expect(r.pauseLateMinutes).toBe(15);
    expect(r.lateMinutes).toBe(30);
    expect(r.overtimeHours).toBe(0.5);
    expect(formatHours(r.overtimeHours)).toBe("00h30");
  });

  it("conserve les heures supplémentaires négatives lorsque le retard dépasse le surplus", () => {
    const r = computeDay({
      ...base, date: "2026-12-18", schedule: { day_type: "travail", start_time: "08:00" } as any,
      punches: [punch("entree", "2026-12-18T09:00:00"), punch("sortie", "2026-12-18T17:30:00")],
    });
    expect(r.workedHours).toBe(8.5);
    expect(r.lateMinutes).toBe(60);
    expect(r.overtimeHours).toBe(-0.5);
    expect(formatHours(r.overtimeHours)).toBe("-00h30");
  });

  it("ne crée pas de déficit supplémentaire sous 8 heures sans retard", () => {
    const r = computeDay({ ...base, date: "2026-12-18", punches: [punch("entree", "2026-12-18T08:00:00"), punch("sortie", "2026-12-18T15:00:00")] });
    expect(r.overtimeHours).toBe(0);
  });

  it("applique l'exemple confirmé : 6h30 travaillées, 1h de retard et 30 min de retard pause donnent -1h30", () => {
    const r = computeDay({
      ...base, date: "2026-12-20", schedule: { day_type: "travail", start_time: "08:00" } as any,
      punches: [
        punch("entree", "2026-12-20T09:00:00"), punch("pause", "2026-12-20T12:00:00"),
        punch("retour", "2026-12-20T13:00:00"), punch("sortie", "2026-12-20T16:00:00"),
      ],
    });
    expect(r.workedHours).toBe(6.5);
    expect(r.lateMinutes).toBe(60);
    expect(r.pauseLateMinutes).toBe(30);
    expect(r.overtimeHours).toBe(-1.5);
    expect(formatHours(r.overtimeHours)).toBe("-01h30");
  });

  it.each(["repos", "travail"])("ne crée pas de déficit sans pointage pour %s", (dayType) => {
    const r = computeDay({ ...base, date: "2026-12-18", schedule: { day_type: dayType } as any, punches: [] });
    expect(r.overtimeHours).toBe(0);
  });
});

describe("computeBalance — récupération férié sur pointage réel", () => {
  const sched = (d: string) => ({ day_type: "travail", work_date: d }) as any;
  it("crédite le férié seulement si l'agent a pointé", () => {
    const params = {
      hireDate: null,
      entries: [],
      schedules: [sched("2026-05-01")],
      holidays: ["2026-05-01"],
      at: new Date("2026-10-18T12:00:00"),
    };
    const noPunch = computeBalance({ ...params, punchedDates: [] });
    expect(noPunch.recupCredit).toBe(0);
    const withPunch = computeBalance({ ...params, punchedDates: ["2026-05-01"] });
    expect(withPunch.recupCredit).toBe(1);
  });

  it("ne crédite pas les fériés travaillés en juin, juillet et août (payés)", () => {
    const days = ["2026-06-15", "2026-07-30", "2026-08-14"];
    const r = computeBalance({
      hireDate: null,
      entries: [],
      schedules: days.map(sched),
      holidays: days,
      punchedDates: days,
      at: new Date("2026-10-18T12:00:00"),
    });
    expect(r.recupCredit).toBe(0);
  });
});

describe("computeDay — férié planifié", () => {
  it("marque absent un employé planifié un jour férié sans pointage", () => {
    const r = computeDay({
      agentId: "a1",
      agentName: "Agent",
      pdvId: "p1",
      schedule: { day_type: "travail" } as any,
      date: "2026-05-01",
      holidayLabel: "Fête du travail",
      punches: [],
      today: "2026-10-18",
    });
    expect(r.absence).toBe(true);
  });
});

describe("computeOvertimeCounters", () => {
  it("exclut les managers et alerte au-delà du plafond légal", () => {
    expect(ANNUAL_OVERTIME_CAP_HOURS).toBe(80);
    const day = (agentId: string, ot: number, date = "2026-10-10") =>
      ({ agentId, overtimeHours: ot, date, dayType: "travail" }) as any;
    const counters = computeOvertimeCounters({
      days: [day("a1", 90), day("m1", 50)],
      agents: [
        { id: "a1", full_name: "Agent", staff_level: "agent" },
        { id: "m1", full_name: "Manager", staff_level: "manager" },
      ],
      year: 2026,
    });
    expect(counters).toHaveLength(1);
    expect(counters[0].agentId).toBe("a1");
    expect(counters[0].earned).toBe(90);
    expect(counters[0].overCap).toBe(true);
  });
});

describe("missingWeeklyRest", () => {
  it("signale une semaine de 7 jours sans repos complet", () => {
    const days = ["2026-10-12", "2026-10-13", "2026-10-14", "2026-10-15", "2026-10-16", "2026-10-17", "2026-10-18"];
    const alerts = missingWeeklyRest({
      schedules: days.map((d) => ({ agent_id: "a1", work_date: d, day_type: "travail" }) as any),
      agents: [{ id: "a1", full_name: "Agent" }],
      from: "2026-10-12",
      to: "2026-10-18",
    });
    expect(alerts).toHaveLength(1);
    expect(alerts[0].week).toBe("2026-10-12");
  });
});
