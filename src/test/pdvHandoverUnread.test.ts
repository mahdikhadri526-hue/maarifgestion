import { describe, expect, it } from "vitest";
import { countUnreadHandovers } from "@/lib/pdvHandovers";

describe("passations non lues", () => {
  it("compte toutes les passations non lues, même créées par le même compte", () => {
    const rows = [{ id: "a", created_by: "u2" }, { id: "b", created_by: "u2" }, { id: "c", created_by: "u1" }];
    expect(countUnreadHandovers(rows, new Set(["a"]), "u1")).toBe(2);
  });
});
