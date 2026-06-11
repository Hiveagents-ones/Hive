import { describe, it, expect } from "vitest";
import { phaseToAct, advanceAct } from "./phaseMap";

describe("phaseToAct", () => {
  it("maps prep to 1", () => expect(phaseToAct("acceptance_prep")).toBe(1));
  it("maps code/api to 2", () => {
    expect(phaseToAct("acceptance_code")).toBe(2);
    expect(phaseToAct("acceptance_api")).toBe(2);
  });
  it("maps ux to 3", () => expect(phaseToAct("acceptance_ux")).toBe(3));
  it("maps scoring to 4", () => expect(phaseToAct("acceptance_scoring")).toBe(4));
  it("maps done/error to 5", () => {
    expect(phaseToAct("acceptance_done")).toBe(5);
    expect(phaseToAct("acceptance_error")).toBe(5);
  });
  it("returns null for unknown phase", () => {
    expect(phaseToAct("random")).toBeNull();
    expect(phaseToAct("")).toBeNull();
  });
});

describe("advanceAct", () => {
  it("advances forward", () => expect(advanceAct(1, 3)).toBe(3));
  it("never goes back", () => expect(advanceAct(3, 1)).toBe(3));
  it("stays put when equal", () => expect(advanceAct(2, 2)).toBe(2));
});
