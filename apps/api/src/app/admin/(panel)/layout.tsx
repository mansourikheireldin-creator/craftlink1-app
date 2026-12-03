import { SignOutButton } from "@clerk/nextjs";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { isAdmin } from "@/lib/admin";

/** Every admin page: signed in AND admin role, checked on the server. */
export default async function AdminPanelLayout({ children }: { children: ReactNode }) {
  const admin = await isAdmin();
  if (admin === null) redirect("/admin/sign-in");
  if (!admin) {
    return (
      <main className="center">
        <div className="card" style={{ maxWidth: 420, textAlign: "center" }}>
          <h2>غير مصرح لك</h2>
          <p className="muted">هذا الحساب ليس حساب إدارة.</p>
          <SignOutButton redirectUrl="/admin/sign-in">
            <button className="secondary">تسجيل الخروج</button>
          </SignOutButton>
        </div>
      </main>
    );
  }
  return (
    <div className="shell">
      <nav className="nav">
        <h1>إدارة Craft</h1>
        <Link href="/admin">نظرة عامة</Link>
        <Link href="/admin/verification">طلبات التوثيق</Link>
        <Link href="/admin/reports">البلاغات</Link>
        <Link href="/admin/users">المستخدمون</Link>
        <Link href="/admin/jobs">الطلبات</Link>
        <Link href="/admin/reviews">التقييمات</Link>
        <Link href="/admin/crafts">الحرف</Link>
        <Link href="/admin/banners">البانرات</Link>
        <div style={{ flex: 1 }} />
        <SignOutButton redirectUrl="/admin/sign-in">
          <button className="secondary">تسجيل الخروج</button>
        </SignOutButton>
      </nav>
      <main className="main">{children}</main>
    </div>
  );
}
