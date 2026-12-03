import type { ReactNode } from "react";
import "./legal.css";

/** Public legal pages (privacy policy, terms): no sign-in, readable on a phone. */
export default function LegalLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ar">
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </head>
      <body>{children}</body>
    </html>
  );
}
