/**
 * Privacy policy and terms of use (Phase 12), in Arabic, French and English. Written with Algerian
 * Law 18-07 (personal data protection) in mind; a DRAFT to be reviewed by a lawyer before launch.
 * The contact email comes from LEGAL_CONTACT_EMAIL so no personal address lives in the code.
 */

export const LEGAL_LANGS = ["ar", "fr", "en"] as const;
export type LegalLang = (typeof LEGAL_LANGS)[number];
export type LegalDocName = "privacy" | "terms";

export type LegalDoc = { title: string; updated: string; intro: string; sections: { heading: string; body: string[] }[] };

const UPDATED = { ar: "آخر تحديث: 3 ديسمبر 2026", fr: "Dernière mise à jour : 3 décembre 2026", en: "Last updated: 3 December 2026" };

export function contactLine(lang: LegalLang): string {
  const email = process.env.LEGAL_CONTACT_EMAIL?.trim();
  if (email) return { ar: `البريد الإلكتروني: ${email}`, fr: `E-mail : ${email}`, en: `Email: ${email}` }[lang];
  return {
    ar: "من داخل التطبيق: الإبلاغ عن مشكلة، أو عبر عنوان البريد الذي سيُنشر هنا قبل الإطلاق.",
    fr: "Depuis l'application (signalement), ou à l'adresse e-mail qui sera publiée ici avant le lancement.",
    en: "From inside the app (report a problem), or at the email address that will be published here before launch.",
  }[lang];
}

const privacy: Record<LegalLang, LegalDoc> = {
  ar: {
    title: "سياسة الخصوصية",
    updated: UPDATED.ar,
    intro:
      "يربط تطبيق Craft العملاء بالحرفيين في ولاية بومرداس. توضح هذه السياسة البيانات التي نجمعها ولماذا وكيف نحميها، مع مراعاة القانون الجزائري رقم 18-07 المتعلق بحماية الأشخاص الطبيعيين في مجال معالجة المعطيات ذات الطابع الشخصي.",
    sections: [
      {
        heading: "1. البيانات التي نجمعها",
        body: [
          "بيانات الحساب: البريد الإلكتروني أو رقم الهاتف المستخدم لتسجيل الدخول، والاسم.",
          "بيانات الملف: الاسم واللقب وتاريخ الميلاد، ورقم الهاتف العام إن اخترت إظهاره، وصورة الملف. وللحرفيين أيضًا: مكان الميلاد وسنوات الخبرة والحرف والبلديات التي يخدمونها وساعات العمل وصور الأعمال.",
          "وثائق التوثيق: الشهادات التي يرفعها الحرفي تُحفظ كملفات خاصة لا يراها إلا فريق الإدارة لمراجعتها.",
          "الطلبات والعروض والمحادثات: وصف الطلبات وصورها، والعروض والأسعار، والرسائل والصور داخل المحادثات، والتقييمات.",
          "الموقع: لا نتتبع موقعك. يُقرأ موقعك الدقيق فقط عندما تضغط بنفسك على «موقعي» لمشاركته في محادثة.",
          "بيانات تقنية: رمز الإشعارات للجهاز، وتقارير الأعطال التقنية (دون محتوى رسائلك) لإصلاح المشاكل.",
        ],
      },
      {
        heading: "2. لماذا نستخدمها",
        body: [
          "لتشغيل الخدمة: إنشاء حسابك، وعرض الحرفيين، وإرسال الطلبات والعروض، والمحادثة، والتقييم.",
          "للأمان: التحقق من الحرفيين، ومعالجة البلاغات، وحظر الحسابات المخالفة.",
          "لإرسال إشعارات تخص نشاطك (عرض جديد، رسالة جديدة، قرار التوثيق…). يمكنك إيقافها من إعدادات هاتفك.",
          "لا نبيع بياناتك ولا نستخدمها للإعلانات الموجّهة.",
        ],
      },
      {
        heading: "3. من يرى بياناتك",
        body: [
          "يرى المستخدمون الآخرون ملفك العام: الاسم والصورة والحرفة والبلدية والتقييمات، ورقم الهاتف فقط إن اخترت إظهاره.",
          "يرى الحرفيون المعنيون وصف طلبك وصوره، ويرى من تحادثه رسائلك.",
          "نستعين بمزوّدي خدمات تقنية لتشغيل التطبيق: تسجيل الدخول (Clerk)، والاستضافة وقاعدة البيانات (Vercel وNeon)، وتخزين الصور (ImageKit)، والمهام الخلفية (Inngest)، والإشعارات (Expo وGoogle Firebase)، وتقارير الأعطال (Sentry). قد تُخزَّن البيانات على خوادم خارج الجزائر، ونقتصر على ما يلزم لتشغيل الخدمة.",
          "قد نكشف البيانات إذا طلبتها سلطة مختصة وفق القانون.",
        ],
      },
      {
        heading: "4. مدة الاحتفاظ",
        body: [
          "نحتفظ ببياناتك ما دام حسابك قائمًا.",
          "عند حذف حسابك من التطبيق (الخصوصية والأمان ← حذف حسابي) نحذف ملفك وصورك ووثائقك ومحادثاتك. تبقى التقييمات التي كتبتها لكن دون اسمك.",
          "قد تبقى نسخ احتياطية تقنية لفترة قصيرة قبل حذفها تلقائيًا.",
        ],
      },
      {
        heading: "5. حقوقك",
        body: [
          "لك الحق في الاطلاع على بياناتك وتصحيحها (من «تعديل الملف»)، والاعتراض على معالجتها، وحذفها (بحذف الحساب).",
          "لتقديم طلب أو شكوى تواصل معنا، ويمكنك أيضًا اللجوء إلى السلطة الوطنية لحماية المعطيات ذات الطابع الشخصي.",
        ],
      },
      {
        heading: "6. المستخدمون من 15 إلى 17 سنة",
        body: [
          "يمكن لمن بلغ 15 سنة إنشاء حساب عميل بموافقة وليّه. يُعرض عليهم إشعار سلامة، وننصحهم بإخبار أحد الوالدين أو الوليّ قبل دعوة أي حرفي إلى المنزل.",
          "يجب أن يكون الحرفي بالغًا (18 سنة فأكثر).",
        ],
      },
      { heading: "7. الأمان", body: ["نستخدم اتصالات مشفرة، ونحصر الوصول إلى الوثائق الخاصة بفريق الإدارة عبر روابط مؤقتة، ونطبق صلاحيات صارمة على كل طلب. لا يوجد نظام آمن تمامًا، لذا أبلغنا فورًا بأي مشكلة."] },
      { heading: "8. التعديلات", body: ["قد نحدّث هذه السياسة. سننشر النسخة الجديدة هنا مع تاريخ التحديث، ونعلمك داخل التطبيق إذا كان التغيير مهمًا."] },
    ],
  },
  fr: {
    title: "Politique de confidentialité",
    updated: UPDATED.fr,
    intro:
      "Craft met en relation des clients et des artisans dans la wilaya de Boumerdès. Cette politique explique quelles données nous collectons, pourquoi et comment nous les protégeons, conformément à la loi algérienne n° 18-07 relative à la protection des personnes physiques dans le traitement des données à caractère personnel.",
    sections: [
      {
        heading: "1. Données collectées",
        body: [
          "Compte : e-mail ou numéro de téléphone de connexion, nom.",
          "Profil : nom, prénom, date de naissance, numéro de téléphone public si vous choisissez de l'afficher, photo. Pour les artisans en plus : lieu de naissance, années d'expérience, métiers, communes desservies, horaires, photos de réalisations.",
          "Documents de vérification : les certificats des artisans sont stockés comme fichiers privés, visibles uniquement par l'équipe d'administration.",
          "Demandes, offres et messages : descriptions et photos des demandes, offres et prix, messages et photos échangés, avis.",
          "Localisation : nous ne suivons pas votre position. Elle n'est lue que lorsque vous appuyez vous-même sur « Ma position » pour la partager dans une conversation.",
          "Données techniques : jeton de notifications de l'appareil et rapports d'erreurs (sans le contenu de vos messages).",
        ],
      },
      {
        heading: "2. Utilisation",
        body: [
          "Faire fonctionner le service : compte, annuaire des artisans, demandes et offres, messagerie, avis.",
          "Sécurité : vérification des artisans, traitement des signalements, suspension des comptes abusifs.",
          "Notifications liées à votre activité (nouvelle offre, nouveau message, décision de vérification…), désactivables dans les réglages du téléphone.",
          "Nous ne vendons pas vos données et ne faisons pas de publicité ciblée.",
        ],
      },
      {
        heading: "3. Qui voit vos données",
        body: [
          "Les autres utilisateurs voient votre profil public : nom, photo, métier, commune, avis, et votre numéro uniquement si vous l'affichez.",
          "Les artisans concernés voient votre demande ; vos interlocuteurs voient vos messages.",
          "Prestataires techniques : Clerk (connexion), Vercel et Neon (hébergement et base de données), ImageKit (images), Inngest (tâches), Expo et Google Firebase (notifications), Sentry (erreurs). Les données peuvent être stockées hors d'Algérie, limitées au strict nécessaire.",
          "Divulgation possible sur demande d'une autorité compétente conformément à la loi.",
        ],
      },
      {
        heading: "4. Conservation",
        body: [
          "Vos données sont conservées tant que votre compte existe.",
          "La suppression du compte (Confidentialité et sécurité → Supprimer mon compte) efface profil, photos, documents et conversations. Vos avis restent, anonymisés.",
          "Des sauvegardes techniques peuvent subsister brièvement avant suppression automatique.",
        ],
      },
      {
        heading: "5. Vos droits",
        body: [
          "Droit d'accès, de rectification (« Modifier le profil »), d'opposition et de suppression (suppression du compte).",
          "Pour toute demande ou réclamation, contactez-nous ; vous pouvez aussi saisir l'Autorité nationale de protection des données à caractère personnel.",
        ],
      },
      {
        heading: "6. Utilisateurs de 15 à 17 ans",
        body: [
          "Dès 15 ans, un compte client peut être créé avec l'accord du représentant légal. Un avis de sécurité est affiché et nous recommandons de prévenir un parent avant d'inviter un artisan à domicile.",
          "Les artisans doivent être majeurs (18 ans ou plus).",
        ],
      },
      { heading: "7. Sécurité", body: ["Connexions chiffrées, accès aux documents privés réservé à l'administration via des liens temporaires, contrôle des droits à chaque requête. Aucun système n'est infaillible : signalez-nous tout problème."] },
      { heading: "8. Modifications", body: ["Nous pouvons mettre à jour cette politique ; la nouvelle version sera publiée ici, et les changements importants signalés dans l'application."] },
    ],
  },
  en: {
    title: "Privacy policy",
    updated: UPDATED.en,
    intro:
      "Craft connects clients with craftsmen in the wilaya of Boumerdès. This policy explains what data we collect, why, and how we protect it, in line with Algerian Law No. 18-07 on the protection of individuals in the processing of personal data.",
    sections: [
      {
        heading: "1. Data we collect",
        body: [
          "Account: the email or phone number you sign in with, and your name.",
          "Profile: first and last name, date of birth, a public phone number if you choose to show it, profile photo. For craftsmen also: place of birth, years of experience, crafts, communes served, working hours and portfolio photos.",
          "Verification documents: certificates uploaded by craftsmen are stored as private files that only the admin team can view.",
          "Requests, offers and chats: request descriptions and photos, offers and prices, messages and photos in chats, and reviews.",
          "Location: we do not track you. Your precise location is read only when you tap “My location” to share it in a chat.",
          "Technical data: your device's notification token and crash reports (without your message content).",
        ],
      },
      {
        heading: "2. Why we use it",
        body: [
          "To run the service: your account, the craftsman directory, requests and offers, chat and reviews.",
          "For safety: verifying craftsmen, handling reports and banning abusive accounts.",
          "To send notifications about your activity (new offer, new message, verification decision…); you can turn them off in your phone settings.",
          "We do not sell your data or use it for targeted advertising.",
        ],
      },
      {
        heading: "3. Who sees your data",
        body: [
          "Other users see your public profile: name, photo, craft, commune and reviews, and your phone number only if you show it.",
          "The relevant craftsmen see your request; the people you chat with see your messages.",
          "Technical providers that run the app: Clerk (sign-in), Vercel and Neon (hosting and database), ImageKit (images), Inngest (background jobs), Expo and Google Firebase (notifications), Sentry (crash reports). Data may be stored outside Algeria, limited to what the service needs.",
          "We may disclose data when a competent authority requires it by law.",
        ],
      },
      {
        heading: "4. How long we keep it",
        body: [
          "We keep your data while your account exists.",
          "When you delete your account in the app (Privacy & safety → Delete my account) we delete your profile, photos, documents and chats. Reviews you wrote stay, without your name.",
          "Technical backups may remain briefly before they are deleted automatically.",
        ],
      },
      {
        heading: "5. Your rights",
        body: [
          "You can access and correct your data (Edit profile), object to its processing, and delete it (delete your account).",
          "Contact us with any request or complaint; you may also contact Algeria's National Authority for the Protection of Personal Data.",
        ],
      },
      {
        heading: "6. Users aged 15 to 17",
        body: [
          "From 15, a client account may be created with a parent's or guardian's consent. A safety notice is shown, and we recommend telling a parent before inviting a craftsman home.",
          "Craftsmen must be adults (18 or over).",
        ],
      },
      { heading: "7. Security", body: ["Encrypted connections, private documents viewable only by admins through short-lived links, and access checks on every request. No system is perfectly secure, so please report any problem to us."] },
      { heading: "8. Changes", body: ["We may update this policy. The new version will be published here with its date, and important changes will be announced in the app."] },
    ],
  },
};

const terms: Record<LegalLang, LegalDoc> = {
  ar: {
    title: "شروط الاستخدام",
    updated: UPDATED.ar,
    intro: "باستخدامك تطبيق Craft فإنك توافق على هذه الشروط. يرجى قراءتها بعناية.",
    sections: [
      {
        heading: "1. ما هو Craft",
        body: [
          "Craft منصة تربط العملاء بالحرفيين المستقلين. لسنا طرفًا في الاتفاق بينكما، ولا نوظف الحرفيين، ولا نضمن جودة العمل أو سعره أو مواعيده.",
          "الدفع يتم مباشرة بين العميل والحرفي خارج التطبيق.",
        ],
      },
      {
        heading: "2. الحساب",
        body: [
          "يجب أن يكون عمر العميل 15 سنة على الأقل (ومن هم دون 18 سنة يحتاجون موافقة الوليّ)، والحرفي 18 سنة على الأقل.",
          "تلتزم بتقديم معلومات صحيحة، وبالحفاظ على سرية حسابك. أنت مسؤول عما يحدث عبر حسابك.",
        ],
      },
      {
        heading: "3. قواعد الاستخدام",
        body: [
          "يُمنع: انتحال الشخصية، والمعلومات أو الشهادات المزيفة، والإساءة أو التهديد أو التحرش، والاحتيال، والمحتوى غير اللائق أو غير القانوني، والرسائل المزعجة، واستعمال بيانات الآخرين لأغراض أخرى.",
          "يلتزم الحرفي بعرض أسعار واضحة وبالعمل باحترافية وضمن القوانين المعمول بها.",
        ],
      },
      {
        heading: "4. التقييمات",
        body: ["يجب أن تكون التقييمات صادقة وتخص عملًا حقيقيًا تم عبر التطبيق. قد نزيل أي تقييم مسيء أو مضلل."],
      },
      {
        heading: "5. السلامة",
        body: [
          "اتخذ الاحتياطات المعقولة قبل دعوة أي شخص إلى منزلك: راجع الملف والتقييمات، ويُفضَّل وجود شخص آخر معك. أبلغ عن أي سلوك مريب من داخل التطبيق.",
          "توثيق الحرفي يعني أننا اطلعنا على وثائقه، ولا يُعد ضمانًا لعمله.",
        ],
      },
      {
        heading: "6. الإيقاف والحذف",
        body: [
          "يحق لنا إخفاء محتوى أو إلغاء طلبات أو حظر حساب يخالف هذه الشروط أو يعرّض الآخرين للخطر.",
          "يمكنك حذف حسابك في أي وقت من التطبيق.",
        ],
      },
      {
        heading: "7. حدود المسؤولية",
        body: ["نقدم التطبيق «كما هو». في حدود ما يسمح به القانون، لسنا مسؤولين عن الأضرار الناتجة عن الاتفاقات أو الأعمال بين المستخدمين."],
      },
      { heading: "8. القانون المطبق", body: ["تخضع هذه الشروط للقانون الجزائري. قد نعدّلها وننشر النسخة الجديدة هنا مع تاريخها."] },
    ],
  },
  fr: {
    title: "Conditions d'utilisation",
    updated: UPDATED.fr,
    intro: "En utilisant Craft, vous acceptez les présentes conditions. Merci de les lire attentivement.",
    sections: [
      {
        heading: "1. Le service",
        body: [
          "Craft est une plateforme qui met en relation des clients et des artisans indépendants. Nous ne sommes pas partie à votre accord, n'employons pas les artisans et ne garantissons ni la qualité, ni le prix, ni les délais des travaux.",
          "Le paiement se fait directement entre le client et l'artisan, hors de l'application.",
        ],
      },
      {
        heading: "2. Compte",
        body: [
          "Les clients doivent avoir au moins 15 ans (accord du représentant légal avant 18 ans) ; les artisans au moins 18 ans.",
          "Vous fournissez des informations exactes et protégez l'accès à votre compte, dont vous êtes responsable.",
        ],
      },
      {
        heading: "3. Règles d'usage",
        body: [
          "Interdits : usurpation d'identité, informations ou certificats falsifiés, insultes, menaces ou harcèlement, fraude, contenu inapproprié ou illégal, spam, usage des données d'autrui à d'autres fins.",
          "L'artisan s'engage à proposer des prix clairs et à travailler de façon professionnelle et conforme à la loi.",
        ],
      },
      { heading: "4. Avis", body: ["Les avis doivent être sincères et porter sur un travail réel réalisé via l'application. Nous pouvons retirer un avis abusif ou trompeur."] },
      {
        heading: "5. Sécurité",
        body: [
          "Prenez des précautions raisonnables avant d'inviter quelqu'un chez vous : consultez le profil et les avis, et soyez de préférence accompagné. Signalez tout comportement suspect depuis l'application.",
          "Un artisan « vérifié » a présenté des documents que nous avons examinés ; ce n'est pas une garantie de son travail.",
        ],
      },
      {
        heading: "6. Suspension et suppression",
        body: [
          "Nous pouvons masquer un contenu, annuler une demande ou suspendre un compte qui enfreint ces conditions ou met autrui en danger.",
          "Vous pouvez supprimer votre compte à tout moment depuis l'application.",
        ],
      },
      { heading: "7. Responsabilité", body: ["L'application est fournie « en l'état ». Dans les limites permises par la loi, nous ne sommes pas responsables des dommages liés aux accords ou travaux entre utilisateurs."] },
      { heading: "8. Droit applicable", body: ["Ces conditions sont régies par le droit algérien. Nous pouvons les modifier ; la nouvelle version sera publiée ici avec sa date."] },
    ],
  },
  en: {
    title: "Terms of use",
    updated: UPDATED.en,
    intro: "By using Craft you agree to these terms. Please read them carefully.",
    sections: [
      {
        heading: "1. What Craft is",
        body: [
          "Craft is a platform that connects clients with independent craftsmen. We are not a party to your agreement, do not employ craftsmen, and do not guarantee the quality, price or timing of any work.",
          "Payment happens directly between the client and the craftsman, outside the app.",
        ],
      },
      {
        heading: "2. Your account",
        body: [
          "Clients must be at least 15 (with a parent's or guardian's consent under 18); craftsmen at least 18.",
          "You must give accurate information and keep your account secure. You are responsible for what happens through it.",
        ],
      },
      {
        heading: "3. Rules",
        body: [
          "Not allowed: impersonation, fake information or certificates, insults, threats or harassment, fraud, inappropriate or illegal content, spam, and using other people's data for other purposes.",
          "Craftsmen commit to clear prices and to working professionally and lawfully.",
        ],
      },
      { heading: "4. Reviews", body: ["Reviews must be honest and about real work arranged through the app. We may remove abusive or misleading reviews."] },
      {
        heading: "5. Safety",
        body: [
          "Take reasonable precautions before inviting anyone home: check the profile and reviews, and preferably have someone with you. Report suspicious behaviour from inside the app.",
          "A “verified” craftsman showed us documents we reviewed; it is not a guarantee of their work.",
        ],
      },
      {
        heading: "6. Suspension and deletion",
        body: [
          "We may hide content, cancel requests or ban an account that breaks these terms or puts others at risk.",
          "You can delete your account at any time in the app.",
        ],
      },
      { heading: "7. Liability", body: ["The app is provided “as is”. To the extent the law allows, we are not liable for damage arising from agreements or work between users."] },
      { heading: "8. Governing law", body: ["These terms are governed by Algerian law. We may change them and will publish the new version here with its date."] },
    ],
  },
};

export function legalDoc(name: LegalDocName, lang: LegalLang): LegalDoc {
  return (name === "privacy" ? privacy : terms)[lang];
}

export function legalLang(value: string | undefined): LegalLang {
  return LEGAL_LANGS.find((l) => l === value) ?? "ar";
}
