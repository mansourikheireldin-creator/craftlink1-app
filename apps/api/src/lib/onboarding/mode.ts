import type { UserRole } from "@/db/schema";
import { ageOn, MIN_CRAFTSMAN_AGE, parseIsoDate, todayIn } from "./age";

/** What the account already has, for deciding a mode switch. */
export type ModeFacts = {
  clientDone: boolean;
  clientBirthDate: string | null;
  hasCraftsman: boolean;
};

/**
 * Switching the active mode (Phase 5):
 * - `switch`: just change users.role (the target profile exists, or the craftsman sign-up starts);
 * - `create_client`: a craftsman without a client profile gets one made from their own details;
 * - `error`: refused (no finished profile at all, or a minor trying to become a craftsman).
 */
export type ModePlan = { kind: "switch" } | { kind: "create_client" } | { kind: "error"; status: number; code: string };

export function planModeSwitch(target: UserRole, facts: ModeFacts, now: Date = new Date()): ModePlan {
  // First-time sign-up picks its role through /api/onboarding/role instead.
  if (!facts.clientDone && !facts.hasCraftsman) return { kind: "error", status: 409, code: "onboarding_incomplete" };

  if (target === "client") return facts.clientDone ? { kind: "switch" } : { kind: "create_client" };

  if (facts.hasCraftsman) return { kind: "switch" };
  // Becoming a craftsman: only adults (the craftsman sign-up checks the age again).
  const birth = facts.clientBirthDate ? parseIsoDate(facts.clientBirthDate) : null;
  if (!birth || ageOn(birth, todayIn(undefined, now)) < MIN_CRAFTSMAN_AGE) {
    return { kind: "error", status: 422, code: "too_young" };
  }
  return { kind: "switch" };
}
