import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { contactLine, LEGAL_LANGS, legalDoc, legalLang, type LegalDocName, type LegalLang } from "@/lib/legal/content";

type Props = { params: Promise<{ doc: string }>; searchParams: Promise<{ lang?: string }> };

const LANG_NAMES: Record<LegalLang, string> = { ar: "العربية", fr: "Français", en: "English" };
const CONTACT_HEADING: Record<LegalLang, string> = { ar: "تواصل معنا", fr: "Nous contacter", en: "Contact us" };
const OTHER: Record<LegalDocName, Record<LegalLang, string>> = {
  privacy: { ar: "شروط الاستخدام", fr: "Conditions d'utilisation", en: "Terms of use" },
  terms: { ar: "سياسة الخصوصية", fr: "Politique de confidentialité", en: "Privacy policy" },
};

function docName(value: string): LegalDocName | null {
  return value === "privacy" || value === "terms" ? value : null;
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const name = docName((await params).doc);
  if (!name) return {};
  return { title: `Craft · ${legalDoc(name, legalLang((await searchParams).lang)).title}` };
}

/** GET /legal/privacy and /legal/terms (?lang=ar|fr|en, Arabic by default). Public pages for the stores and the app. */
export default async function LegalPage({ params, searchParams }: Props) {
  const name = docName((await params).doc);
  if (!name) notFound();
  const lang = legalLang((await searchParams).lang);
  const doc = legalDoc(name, lang);
  const other: LegalDocName = name === "privacy" ? "terms" : "privacy";

  return (
    <main className="legal" dir={lang === "ar" ? "rtl" : "ltr"} lang={lang}>
      <header>
        <span className="brand">Craft</span>
        <nav aria-label="Language">
          {LEGAL_LANGS.map((l) => (
            <Link key={l} href={`/legal/${name}?lang=${l}`} aria-current={l === lang ? "page" : undefined} lang={l}>
              {LANG_NAMES[l]}
            </Link>
          ))}
        </nav>
      </header>
      <h1>{doc.title}</h1>
      <p className="updated">{doc.updated}</p>
      <p>{doc.intro}</p>
      {doc.sections.map((s) => (
        <section key={s.heading}>
          <h2>{s.heading}</h2>
          <ul>
            {s.body.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </section>
      ))}
      <section>
        <h2>{CONTACT_HEADING[lang]}</h2>
        <p>{contactLine(lang)}</p>
      </section>
      <p className="other">
        <Link href={`/legal/${other}?lang=${lang}`}>{OTHER[name][lang]}</Link>
      </p>
    </main>
  );
}
