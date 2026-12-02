import { ClerkProvider } from "@clerk/nextjs";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./admin.css";

export const metadata: Metadata = { title: "لوحة إدارة Craft", robots: { index: false, follow: false } };

/** Root layout for the admin panel (Phase 11): Arabic, right to left, Clerk web session. */
export default function AdminRootLayout({ children }: { children: ReactNode }) {
  return (
    <ClerkProvider>
      <html lang="ar" dir="rtl">
        <body>{children}</body>
      </html>
    </ClerkProvider>
  );
}
