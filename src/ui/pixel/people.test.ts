import { describe, expect, it } from "vitest";
import cast from "./cast/cast.json";
import faces from "./cast/faces.json";

const files = new Set(Object.keys(import.meta.glob("./cast/*.png")));

describe("illustrated cast", () => {
  it("ships the picture and the repaint mask of everyone listed", () => {
    for (const name of Object.keys(cast)) {
      expect(files.has(`./cast/${name}.png`), `${name}.png`).toBe(true);
      expect(files.has(`./cast/${name}.mask.png`), `${name}.mask.png`).toBe(true);
    }
  });

  it("has someone for every stage of life and sex, so nobody falls back to the drawn shapes", () => {
    const have = new Set(Object.values(cast).map((c) => `${c.stage}/${c.sex}`));
    for (const stage of ["child", "teen", "adult", "senior"]) for (const sex of ["male", "female"]) expect(have.has(`${stage}/${sex}`), `${stage}/${sex}`).toBe(true);
    expect(Object.values(cast).some((c) => c.stage === "baby")).toBe(true);
  });

  it("covers every hair style a family member can have, for adults", () => {
    const styles = (sex: string) => new Set(Object.values(cast).filter((c) => c.stage === "adult" && c.sex === sex).map((c) => c.style));
    for (const style of ["short", "spiky"]) expect(styles("male").has(style), style).toBe(true);
    for (const style of ["long", "bob", "bun"]) expect(styles("female").has(style), style).toBe(true);
  });

  it("has the robot, and both pets awake and asleep, with fur that can be repainted", () => {
    const stages = new Map(Object.values(cast).map((c) => [c.stage, c]));
    expect(stages.has("robot")).toBe(true);
    for (const stage of ["dog", "dog-asleep", "cat", "cat-asleep"]) expect(stages.get(stage)?.hair, stage).toBeTruthy();
  });

  it("knows where the face of every person is, so all of them blink, talk and cry", () => {
    const people = Object.entries(cast).filter(([, c]) => ["baby", "child", "teen", "adult", "senior"].includes(c.stage));
    for (const [name] of people) {
      const face = (faces as Record<string, { eyes?: number[][]; mouth?: number[]; hem?: number | null; hand?: number }>)[name];
      expect(face?.eyes, name).toHaveLength(2);
      const [left, right] = face.eyes!;
      expect(left[0], `${name}: left eye before the right`).toBeLessThan(right[0]);
      expect(face.mouth![1], `${name}: mouth below the eyes`).toBeGreaterThan(Math.max(left[1], right[1]));
      if (face.hem) expect(face.hand, `${name}: whoever walks swings the arms`).toBeGreaterThan(0.6);
    }
  });
});
