import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { ClientProfile, User } from "@/db/schema";
import { planModeSwitch } from "./mode";
import { toOnboardingState } from "./state-view";

const NOW = new Date("2026-12-02T10:00:00Z");
const adultClient = { clientDone: true, clientBirthDate: "1990-01-01", hasCraftsman: false };

describe("planModeSwitch", () => {
  it("lets an adult client start the craftsman sign-up, but not a minor", () => {
    assert.deepEqual(planModeSwitch("craftsman", adultClient, NOW), { kind: "switch" });
    // 17 years old on NOW.
    const minor = { ...adultClient, clientBirthDate: "2009-06-01" };
    assert.deepEqual(planModeSwitch("craftsman", minor, NOW), { kind: "error", status: 422, code: "too_young" });
  });

  it("switches between existing profiles, and makes a client profile for a craftsman", () => {
    const both = { ...adultClient, hasCraftsman: true };
    assert.deepEqual(planModeSwitch("client", both, NOW), { kind: "switch" });
    assert.deepEqual(planModeSwitch("craftsman", both, NOW), { kind: "switch" });
    const craftsmanOnly = { clientDone: false, clientBirthDate: null, hasCraftsman: true };
    assert.deepEqual(planModeSwitch("client", craftsmanOnly, NOW), { kind: "create_client" });
  });

  it("refuses accounts that haven't finished any sign-up", () => {
    const none = { clientDone: false, clientBirthDate: null, hasCraftsman: false };
    assert.equal(planModeSwitch("client", none, NOW).kind, "error");
  });
});

describe("toOnboardingState with two profiles", () => {
  const user = (role: User["role"]) => ({ id: "u1", role }) as User;
  const client = { birthDate: "1990-01-01", onboardingCompletedAt: NOW, firstName: "A", lastName: "B" } as ClientProfile;

  it("follows the active mode", () => {
    // A client who chose "become a craftsman" is sent to the craftsman sign-up.
    const becoming = toOnboardingState(user("craftsman"), client);
    assert.equal(becoming.step, "craftsman_profile");
    assert.deepEqual(becoming.modes, ["client"]);
    assert.equal(toOnboardingState(user("client"), client).step, "complete");
  });
});
