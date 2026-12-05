export interface ApologyStep {
  eyebrow: string;
  title: string;
  body: string;
  actionLabel: string;
  bloomTarget: number;
  bowTarget: number;
}

export const APOLOGY_STEPS: readonly ApologyStep[] = [
  {
    eyebrow: "A quiet note for you",
    title: "I am truly sorry.",
    body: "I let you down when you deserved patience and care. Before anything else, I wanted to offer you something gentle and honest.",
    actionLabel: "Open the first petal",
    bloomTarget: 0.24,
    bowTarget: 0.28,
  },
  {
    eyebrow: "Without excuses",
    title: "You didn't deserve that.",
    body: "I've replayed what happened and I see how my words and silence hurt you. You matter far too much to ever be left feeling unheard.",
    actionLabel: "Read on",
    bloomTarget: 0.48,
    bowTarget: 0.18,
  },
  {
    eyebrow: "What I promise",
    title: "I will do better.",
    body: "Not just today, and not just in words. I want to listen closer, slow down when it counts, and show you how deeply I value us.",
    actionLabel: "One last thing",
    bloomTarget: 0.72,
    bowTarget: 0.08,
  },
  {
    eyebrow: "Whenever you're ready",
    title: "Will you forgive me?",
    body: "There is no rush. Take all the time you need — this bloom is yours either way.",
    actionLabel: "I forgive you",
    bloomTarget: 0.84,
    bowTarget: 0.04,
  },
] as const;

export const HESITATION_PROMISES: readonly string[] = [
  "That's completely fair. I'm not going anywhere — I'll wait as long as you need.",
  "I understand it takes time to heal. Even if you're still upset, I'm still sorry.",
  "No pressure at all. I just wanted you to know my apology is real, not rushed.",
  "Whenever your heart softens a little, I'll be right here ready to make it right.",
] as const;

export type ApologyPhase = "reading" | "forgiven";

export interface ApologyState {
  stepIndex: number;
  phase: ApologyPhase;
  hesitationCount: number;
}

export interface FlowerTargets {
  bloom: number;
  bow: number;
  radiance: number;
  swaySpeed: number;
}

export interface FlowerKinematics {
  bloom: number;
  bow: number;
  radiance: number;
  elapsed: number;
}

export const INITIAL_APOLOGY_STATE: ApologyState = {
  stepIndex: 0,
  phase: "reading",
  hesitationCount: 0,
};

export const INITIAL_KINEMATICS: FlowerKinematics = {
  bloom: 0.14,
  bow: 0.34,
  radiance: 0.15,
  elapsed: 0,
};

const BLOOM_RESPONSE = 2.6;
const BOW_RESPONSE = 3.2;
const RADIANCE_RESPONSE = 2.2;
const MAX_DT = 0.05;

export const MAX_RECIPIENT_NAME_LENGTH = 60;

export function sanitizeRecipientName(raw: string): string {
  return raw.trim().replace(/\s+/g, " ").slice(0, MAX_RECIPIENT_NAME_LENGTH);
}

export function parseRecipientFromSearch(search: string): string | null {
  const params = new URLSearchParams(search);
  const raw = params.get("to");
  if (!raw) return null;
  const clean = sanitizeRecipientName(raw);
  return clean.length > 0 ? clean : null;
}

export function buildApologyUrl(origin: string, pathname: string, recipientName: string): string {
  const clean = sanitizeRecipientName(recipientName);
  const basePath = pathname === "/" ? "/" : pathname.replace(/\/+$/, "");
  const params = new URLSearchParams({ to: clean });
  return `${origin}${basePath}?${params.toString()}`;
}

export function getCurrentStep(state: ApologyState): ApologyStep {
  const clamped = Math.max(0, Math.min(state.stepIndex, APOLOGY_STEPS.length - 1));
  return APOLOGY_STEPS[clamped] ?? APOLOGY_STEPS[0]!;
}

export function isFinalStep(state: ApologyState): boolean {
  return state.stepIndex >= APOLOGY_STEPS.length - 1;
}

export function getHesitationMessage(hesitationCount: number): string | null {
  if (hesitationCount <= 0) return null;
  const idx = (hesitationCount - 1) % HESITATION_PROMISES.length;
  return HESITATION_PROMISES[idx] ?? HESITATION_PROMISES[0]!;
}

export function advanceStep(state: ApologyState): ApologyState {
  if (state.phase === "forgiven") return state;
  const nextIndex = Math.min(state.stepIndex + 1, APOLOGY_STEPS.length - 1);
  return { ...state, stepIndex: nextIndex };
}

export function registerHesitation(state: ApologyState): ApologyState {
  if (state.phase === "forgiven") return state;
  return { ...state, hesitationCount: state.hesitationCount + 1 };
}

export function acceptForgiveness(state: ApologyState): ApologyState {
  return {
    stepIndex: APOLOGY_STEPS.length - 1,
    phase: "forgiven",
    hesitationCount: state.hesitationCount,
  };
}

export function resetApology(): ApologyState {
  return { ...INITIAL_APOLOGY_STATE };
}

export function computeFlowerTargets(state: ApologyState): FlowerTargets {
  if (state.phase === "forgiven") {
    return { bloom: 1.0, bow: -0.06, radiance: 1.0, swaySpeed: 1.2 };
  }
  const step = getCurrentStep(state);
  const hesitationDroop = Math.min(state.hesitationCount * 0.06, 0.22);
  const hesitationClose = Math.min(state.hesitationCount * 0.05, 0.18);
  return {
    bloom: Math.max(0.18, step.bloomTarget - hesitationClose),
    bow: step.bowTarget + hesitationDroop,
    radiance: 0.2 + step.bloomTarget * 0.45,
    swaySpeed: 0.78 + step.bloomTarget * 0.25,
  };
}

export function stepFlowerKinematics(
  current: FlowerKinematics,
  targets: FlowerTargets,
  rawDelta: number,
): void {
  const dt = Math.min(Math.max(rawDelta, 0), MAX_DT);
  current.elapsed += dt;
  const bloomAlpha = 1 - Math.exp(-BLOOM_RESPONSE * dt);
  const bowAlpha = 1 - Math.exp(-BOW_RESPONSE * dt);
  const radAlpha = 1 - Math.exp(-RADIANCE_RESPONSE * dt);

  current.bloom += (targets.bloom - current.bloom) * bloomAlpha;
  current.bow += (targets.bow - current.bow) * bowAlpha;
  current.radiance += (targets.radiance - current.radiance) * radAlpha;
}