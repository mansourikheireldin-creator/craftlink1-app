import { SignIn } from "@clerk/nextjs";

/** Admin sign-in with Clerk; the panel then checks the admin role on the server. */
export default function AdminSignInPage() {
  return (
    <main className="center">
      <SignIn routing="path" path="/admin/sign-in" forceRedirectUrl="/admin" />
    </main>
  );
}
