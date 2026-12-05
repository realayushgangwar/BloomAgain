import { describe, expect, it } from "vitest";
import {
  INITIAL_APOLOGY_STATE,
  INITIAL_KINEMATICS,
  acceptForgiveness,
  advanceStep,
  buildApologyUrl,
  computeFlowerTargets,
  parseRecipientFromSearch,
  registerHesitation,
  sanitizeRecipientName,
  stepFlowerKinematics,
} from "./apology-state";

describe("recipient link rules", () => {
  it("builds a link carrying only the trimmed recipient name and parses it back", () => {
    const url = buildApologyUrl("https://example.com", "/", "  Maya   Lin  ");
    expect(url).toBe("https://example.com/?to=Maya+Lin");
    expect(parseRecipientFromSearch(new URL(url).search)).toBe("Maya Lin");
  });

  it("returns null when no recipient name is present or it is blank", () => {
    expect(parseRecipientFromSearch("")).toBeNull();
    expect(parseRecipientFromSearch("?to=%20%20")).toBeNull();
    expect(sanitizeRecipientName("   ")).toBe("");
  });
});

describe("apology bloom kinematics", () => {
  it("opens the flower further as apology steps advance and blooms fully on forgiveness", () => {
    const s0 = computeFlowerTargets(INITIAL_APOLOGY_STATE);
    const s1 = computeFlowerTargets(advanceStep(INITIAL_APOLOGY_STATE));
    const forgiven = computeFlowerTargets(acceptForgiveness(INITIAL_APOLOGY_STATE));

    expect(s1.bloom).toBeGreaterThan(s0.bloom);
    expect(forgiven.bloom).toBe(1.0);
    expect(forgiven.radiance).toBe(1.0);
  });

  it("gently bows the flower when the recipient asks for a moment", () => {
    const finalStepState = { stepIndex: 3, phase: "reading" as const, hesitationCount: 0 };
    const before = computeFlowerTargets(finalStepState);
    const after = computeFlowerTargets(registerHesitation(finalStepState));

    expect(after.bow).toBeGreaterThan(before.bow);
    expect(after.bloom).toBeLessThan(before.bloom);
  });

  it("converges smoothly toward targets with clamped delta time", () => {
    const kin = { ...INITIAL_KINEMATICS };
    const targets = computeFlowerTargets(acceptForgiveness(INITIAL_APOLOGY_STATE));
    for (let i = 0; i < 120; i++) {
      stepFlowerKinematics(kin, targets, 0.05);
    }
    expect(kin.bloom).toBeGreaterThan(0.99);
    expect(kin.radiance).toBeGreaterThan(0.99);
  });
});