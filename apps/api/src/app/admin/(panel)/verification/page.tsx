import { asc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { communes, craftsmanCertificates, craftsmanProfiles } from "@/db/schema";
import { requireAdmin, signedImageUrl } from "@/lib/admin";
import { approveVerification, rejectVerification } from "../../actions";

export const dynamic = "force-dynamic";

/** Pending verification requests, oldest first, with their PRIVATE certificates (10-minute links). */
export default async function VerificationQueue() {
  await requireAdmin();
  const pending = await db
    .select({
      id: craftsmanProfiles.id,
      firstName: craftsmanProfiles.firstName,
      lastName: craftsmanProfiles.lastName,
      qualification: craftsmanProfiles.qualification,
      experienceYears: craftsmanProfiles.experienceYears,
      submittedAt: craftsmanProfiles.verificationSubmittedAt,
      commune: communes.nameAr,
    })
    .from(craftsmanProfiles)
    .innerJoin(communes, eq(communes.slug, craftsmanProfiles.mainCommuneSlug))
    .where(eq(craftsmanProfiles.verificationStatus, "pending"))
    .orderBy(asc(craftsmanProfiles.verificationSubmittedAt))
    .limit(50);

  const certs = pending.length
    ? await db
        .select({ profileId: craftsmanCertificates.profileId, path: craftsmanCertificates.filePath })
        .from(craftsmanCertificates)
        .where(inArray(craftsmanCertificates.profileId, pending.map((p) => p.id)))
    : [];

  return (
    <>
      <h2>طلبات التوثيق ({pending.length})</h2>
      {pending.length === 0 ? <p className="muted">لا توجد طلبات بانتظار المراجعة.</p> : null}
      {pending.map((p) => (
        <div key={p.id} className="item">
          <div className="row">
            <strong>
              {p.firstName} {p.lastName}
            </strong>
            <span className="badge">{p.commune}</span>
            <span className="muted">
              {p.qualification === "certificate" ? "يصرّح بشهادة" : "خبرة فقط"} · {p.experienceYears} سنة خبرة ·{" "}
              {p.submittedAt?.toLocaleDateString("ar-DZ")}
            </span>
          </div>
          <div className="thumbs">
            {certs
              .filter((c) => c.profileId === p.id)
              .map((c) => {
                const url = signedImageUrl(c.path);
                return url ? (
                  <a key={c.path} href={url} target="_blank" rel="noreferrer">
                    {/* eslint-disable-next-line @next/next/no-img-element -- short-lived signed private URL */}
                    <img src={url} alt="وثيقة" />
                  </a>
                ) : null;
              })}
          </div>
          <div className="row">
            <form action={approveVerification}>
              <input type="hidden" name="profileId" value={p.id} />
              <button type="submit">قبول التوثيق</button>
            </form>
            <form action={rejectVerification} className="row">
              <input type="hidden" name="profileId" value={p.id} />
              <input type="text" name="note" placeholder="سبب الرفض (يظهر للحرفي)" maxLength={300} />
              <button type="submit" className="danger">
                رفض
              </button>
            </form>
          </div>
        </div>
      ))}
    </>
  );
}
