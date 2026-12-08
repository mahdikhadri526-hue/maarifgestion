import { describe, expect, it } from "vitest";
import { countUnreadHandovers } from "@/lib/pdvHandovers";

describe("passations non lues", () => {
  it("compte les passations des autres non encore lues", () => {
    const rows = [{ id: "a", created_by: "u2" }, { id: "b", created_by: "u2" }, { id: "c", created_by: "u1" }];
    expect(countUnreadHandovers(rows, new Set(["a"]), "u1")).toBe(1);
  });
});
