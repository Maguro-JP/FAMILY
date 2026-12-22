import { describe, expect, it } from "vitest";
import { HAIR_BACK, HAIR_FRONT, HAIR_SIDE } from "./people";

describe("hair maps", () => {
  it("has every style from every side, each row as wide as the head and its margins", () => {
    for (const map of [HAIR_FRONT, HAIR_SIDE, HAIR_BACK]) {
      expect(Object.keys(map).sort()).toEqual(["baby", "bob", "bun", "long", "short", "spiky"]);
      for (const rows of Object.values(map)) for (const row of rows) expect(row).toMatch(/^[HLhs.]{14}$/);
    }
  });
});
