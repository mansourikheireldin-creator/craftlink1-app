import { Inngest } from "inngest";

// The mode comes from the environment, not from code:
// - Local: INNGEST_DEV=1 (apps/api/.env.local) talks to the Inngest Dev Server on
//   http://localhost:8288 and needs no keys.
// - Deployed: leave INNGEST_DEV unset; cloud mode needs INNGEST_EVENT_KEY and INNGEST_SIGNING_KEY.
export const inngest = new Inngest({ id: "craft-api" });

// Payload for clerk/user.created and clerk/user.updated.
export type ClerkUserData = {
  clerkId: string;
  email: string | null;
  firstName: string | null;
  lastName: string | null;
  imageUrl: string | null;
};

export type ClerkUserCreatedData = ClerkUserData;
export type ClerkUserUpdatedData = ClerkUserData;

export type ClerkUserDeletedData = {
  clerkId: string;
};
