import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  doublePrecision,
  index,
  integer,
  pgTable,
  primaryKey,
  smallint,
  text,
  time,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const USER_ROLES = ["client", "craftsman"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    clerkId: text("clerk_id").notNull().unique(),
    // email / first_name / last_name / image_url mirror Clerk and are rewritten by the
    // clerk/user.* Inngest sync. App-owned data lives in its own columns and tables.
    email: text("email"),
    firstName: text("first_name"),
    lastName: text("last_name"),
    imageUrl: text("image_url"),
    /** Role chosen during onboarding. Null until the user picks one. */
    role: text("role", { enum: USER_ROLES }),
    /** Phase 12: banned by an admin. Banned accounts are refused by the API and hidden everywhere. */
    bannedAt: timestamp("banned_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [check("users_role_check", sql`${t.role} is null or ${t.role} in ('client', 'craftsman')`)],
);

/**
 * Client profile collected during client onboarding. One row per user.
 * Names here are what the user typed in onboarding, independent of the Clerk identity names.
 */
export const clientProfiles = pgTable(
  "client_profiles",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .unique()
      .references(() => users.id, { onDelete: "cascade" }),
    firstName: text("first_name").notNull(),
    lastName: text("last_name").notNull(),
    birthDate: date("birth_date", { mode: "string" }).notNull(),
    /** Optional public contact number (E.164), separate from any sign-in phone number. */
    publicPhone: text("public_phone"),
    /** Only true when the user explicitly opted in, and only possible with a number. */
    showPublicPhone: boolean("show_public_phone").notNull().default(false),
    /** Set when a 15–17 year old acknowledges the safety notice. */
    safetyNoticeAcknowledgedAt: timestamp("safety_notice_acknowledged_at", { withTimezone: true }),
    onboardingCompletedAt: timestamp("onboarding_completed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    check(
      "client_profiles_show_phone_requires_phone",
      sql`${t.showPublicPhone} = false or ${t.publicPhone} is not null`,
    ),
  ],
);

/**
 * Craft categories (reference data, seeded by migration 0002). Keyed by a stable slug so the app
 * can map icons and other code can refer to a craft without an id lookup. "other" means the
 * craftsman typed their own craft name (craftsman_crafts.custom_craft_name).
 */
export const crafts = pgTable("crafts", {
  slug: text("slug").primaryKey(),
  nameAr: text("name_ar").notNull(),
  nameFr: text("name_fr").notNull(),
  nameEn: text("name_en").notNull(),
  sortOrder: smallint("sort_order").notNull(),
  /** Phase 11: inactive crafts can't be picked for new profiles or requests; existing ones keep it. */
  active: boolean("active").notNull().default(true),
  /** Phase 11: icon key chosen by an admin (the app maps it to a symbol); null = by slug / generic. */
  icon: text("icon"),
});

/** Communes served by the app (reference data, seeded by migration 0002). Boumerdès = wilaya 35. */
export const communes = pgTable(
  "communes",
  {
    slug: text("slug").primaryKey(),
    wilayaCode: smallint("wilaya_code").notNull(),
    nameAr: text("name_ar").notNull(),
    nameFr: text("name_fr").notNull(),
  },
  (t) => [unique("communes_wilaya_name_fr_unique").on(t.wilayaCode, t.nameFr)],
);

export const VERIFICATION_STATUSES = ["none", "pending", "verified", "rejected"] as const;
export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number];

export const QUALIFICATIONS = ["certificate", "experience_only"] as const;
export type Qualification = (typeof QUALIFICATIONS)[number];

/**
 * Craftsman profile. Written once, in one transaction, when craftsman onboarding is submitted,
 * so a row always describes a finished onboarding. One row per user.
 */
export const craftsmanProfiles = pgTable(
  "craftsman_profiles",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .unique()
      .references(() => users.id, { onDelete: "cascade" }),
    firstName: text("first_name").notNull(),
    lastName: text("last_name").notNull(),
    birthDate: date("birth_date", { mode: "string" }).notNull(),
    birthPlace: text("birth_place").notNull(),
    experienceYears: smallint("experience_years").notNull(),
    qualification: text("qualification", { enum: QUALIFICATIONS }).notNull(),
    mainCommuneSlug: text("main_commune_slug")
      .notNull()
      .references(() => communes.slug),
    /** "Available now" switch. Independent of the weekly working hours. */
    availableNow: boolean("available_now").notNull().default(false),
    /** Review totals (Phase 8), kept in step with `reviews` so the average is cheap to show. */
    ratingSum: integer("rating_sum").notNull().default(0),
    ratingCount: integer("rating_count").notNull().default(0),
    /** Phase 9: certificate review. An admin moves pending → verified or rejected (with a note). */
    verificationStatus: text("verification_status", { enum: VERIFICATION_STATUSES }).notNull().default("none"),
    verificationNote: text("verification_note"),
    verificationSubmittedAt: timestamp("verification_submitted_at", { withTimezone: true }),
    verifiedAt: timestamp("verified_at", { withTimezone: true }),
    bio: text("bio"),
    /** Profile photo on ImageKit: both set or both null. Local device URIs are never stored. */
    photoFileId: text("photo_file_id"),
    photoPath: text("photo_path"),
    onboardingCompletedAt: timestamp("onboarding_completed_at", { withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    check("craftsman_profiles_experience_range", sql`${t.experienceYears} between 0 and 60`),
    check(
      "craftsman_profiles_qualification_check",
      sql`${t.qualification} in ('certificate', 'experience_only')`,
    ),
    check("craftsman_profiles_bio_length", sql`${t.bio} is null or char_length(${t.bio}) <= 300`),
    check(
      "craftsman_profiles_photo_pair",
      sql`(${t.photoFileId} is null) = (${t.photoPath} is null)`,
    ),
    index("craftsman_profiles_main_commune_idx").on(t.mainCommuneSlug),
    check(
      "craftsman_profiles_verification_status",
      sql`${t.verificationStatus} in ('none', 'pending', 'verified', 'rejected')`,
    ),
  ],
);

/** Portfolio photos on ImageKit (fileId + path), in display order; at most 6 per profile. */
export const craftsmanPortfolioPhotos = pgTable(
  "craftsman_portfolio_photos",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    profileId: uuid("profile_id")
      .notNull()
      .references(() => craftsmanProfiles.id, { onDelete: "cascade" }),
    fileId: text("file_id").notNull().unique(),
    filePath: text("file_path").notNull(),
    position: smallint("position").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("craftsman_portfolio_photos_position_unique").on(t.profileId, t.position),
    check("craftsman_portfolio_photos_position_range", sql`${t.position} between 0 and 5`),
  ],
);

/** Primary craft (exactly one per profile) and additional specialties. */
export const craftsmanCrafts = pgTable(
  "craftsman_crafts",
  {
    profileId: uuid("profile_id")
      .notNull()
      .references(() => craftsmanProfiles.id, { onDelete: "cascade" }),
    craftSlug: text("craft_slug")
      .notNull()
      .references(() => crafts.slug),
    isPrimary: boolean("is_primary").notNull().default(false),
    /** The typed craft name; present exactly when craft_slug is "other". */
    customCraftName: text("custom_craft_name"),
  },
  (t) => [
    primaryKey({ columns: [t.profileId, t.craftSlug] }),
    uniqueIndex("craftsman_crafts_one_primary").on(t.profileId).where(sql`${t.isPrimary}`),
    index("craftsman_crafts_craft_idx").on(t.craftSlug),
    check(
      "craftsman_crafts_custom_name_only_for_other",
      sql`(${t.craftSlug} = 'other') = (${t.customCraftName} is not null)`,
    ),
  ],
);

/** Communes a craftsman serves. Always includes the profile's main commune. */
export const craftsmanServiceCommunes = pgTable(
  "craftsman_service_communes",
  {
    profileId: uuid("profile_id")
      .notNull()
      .references(() => craftsmanProfiles.id, { onDelete: "cascade" }),
    communeSlug: text("commune_slug")
      .notNull()
      .references(() => communes.slug),
  },
  (t) => [
    primaryKey({ columns: [t.profileId, t.communeSlug] }),
    index("craftsman_service_communes_commune_idx").on(t.communeSlug),
  ],
);

/**
 * Weekly working hours: one row per working day, so a day off has no hours at all.
 * weekday follows JavaScript's Date#getDay: 0 = Sunday … 6 = Saturday.
 */
export const craftsmanWorkingHours = pgTable(
  "craftsman_working_hours",
  {
    profileId: uuid("profile_id")
      .notNull()
      .references(() => craftsmanProfiles.id, { onDelete: "cascade" }),
    weekday: smallint("weekday").notNull(),
    startsAt: time("starts_at").notNull(),
    endsAt: time("ends_at").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.profileId, t.weekday] }),
    check("craftsman_working_hours_weekday_range", sql`${t.weekday} between 0 and 6`),
    check("craftsman_working_hours_end_after_start", sql`${t.endsAt} > ${t.startsAt}`),
  ],
);

// ---------- Phase 6: jobs (client requests) and offers ----------

export const JOB_URGENCIES = ["normal", "urgent"] as const;
export type JobUrgency = (typeof JOB_URGENCIES)[number];
/** open → in_progress (an offer accepted) → completed; open/in_progress → cancelled by the client. */
export const JOB_STATUSES = ["open", "in_progress", "completed", "cancelled"] as const;
export type JobStatus = (typeof JOB_STATUSES)[number];
export const OFFER_STATUSES = ["pending", "accepted", "withdrawn", "declined"] as const;
export type OfferStatus = (typeof OFFER_STATUSES)[number];

/** A client's request for a craft in a commune. Matching craftsmen are notified and send offers. */
export const jobs = pgTable(
  "jobs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    clientUserId: uuid("client_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    craftSlug: text("craft_slug")
      .notNull()
      .references(() => crafts.slug),
    communeSlug: text("commune_slug")
      .notNull()
      .references(() => communes.slug),
    description: text("description").notNull(),
    /** Optional GPS point (both or neither), shared only with craftsmen the client deals with. */
    latitude: doublePrecision("latitude"),
    longitude: doublePrecision("longitude"),
    urgency: text("urgency", { enum: JOB_URGENCIES }).notNull().default("normal"),
    status: text("status", { enum: JOB_STATUSES }).notNull().default("open"),
    /** Set when the client stops taking offers (e.g. after accepting one). */
    offersClosed: boolean("offers_closed").notNull().default(false),
    cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    check("jobs_urgency_check", sql`${t.urgency} in ('normal', 'urgent')`),
    check("jobs_status_check", sql`${t.status} in ('open', 'in_progress', 'completed', 'cancelled')`),
    check("jobs_description_length", sql`char_length(${t.description}) between 10 and 1000`),
    check("jobs_location_pair", sql`(${t.latitude} is null) = (${t.longitude} is null)`),
    check(
      "jobs_location_range",
      sql`${t.latitude} is null or (${t.latitude} between -90 and 90 and ${t.longitude} between -180 and 180)`,
    ),
    check("jobs_cancelled_at", sql`(${t.status} = 'cancelled') = (${t.cancelledAt} is not null)`),
    // Craftsmen browse open jobs by craft and commune; clients list their own, newest first.
    index("jobs_match_idx").on(t.status, t.craftSlug, t.communeSlug),
    index("jobs_client_idx").on(t.clientUserId, t.createdAt),
  ],
);

/** Job photos on ImageKit (fileId + path), in display order; at most 5 per job. */
export const jobPhotos = pgTable(
  "job_photos",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    jobId: uuid("job_id")
      .notNull()
      .references(() => jobs.id, { onDelete: "cascade" }),
    fileId: text("file_id").notNull().unique(),
    filePath: text("file_path").notNull(),
    position: smallint("position").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("job_photos_position_unique").on(t.jobId, t.position),
    check("job_photos_position_range", sql`${t.position} between 0 and 4`),
  ],
);

/** A craftsman's offer on a job: one per craftsman and job. */
export const offers = pgTable(
  "offers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    jobId: uuid("job_id")
      .notNull()
      .references(() => jobs.id, { onDelete: "cascade" }),
    craftsmanProfileId: uuid("craftsman_profile_id")
      .notNull()
      .references(() => craftsmanProfiles.id, { onDelete: "cascade" }),
    /** Estimate in Algerian dinars. */
    priceDzd: integer("price_dzd").notNull(),
    message: text("message").notNull(),
    status: text("status", { enum: OFFER_STATUSES }).notNull().default("pending"),
    acceptedAt: timestamp("accepted_at", { withTimezone: true }),
    /** Phase 8: one side marks the accepted work done, the other confirms. */
    doneRequestedBy: text("done_requested_by", { enum: ["client", "craftsman"] }),
    doneRequestedAt: timestamp("done_requested_at", { withTimezone: true }),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    unique("offers_job_craftsman_unique").on(t.jobId, t.craftsmanProfileId),
    check("offers_status_check", sql`${t.status} in ('pending', 'accepted', 'withdrawn', 'declined')`),
    check("offers_price_range", sql`${t.priceDzd} between 1 and 10000000`),
    check("offers_message_length", sql`char_length(${t.message}) between 1 and 500`),
    check("offers_accepted_at", sql`(${t.status} = 'accepted') = (${t.acceptedAt} is not null)`),
    check("offers_done_requested_by", sql`${t.doneRequestedBy} is null or ${t.doneRequestedBy} in ('client', 'craftsman')`),
    check("offers_done_pair", sql`(${t.doneRequestedBy} is null) = (${t.doneRequestedAt} is null)`),
    check("offers_completed_accepted", sql`${t.completedAt} is null or (${t.status} = 'accepted' and ${t.doneRequestedBy} is not null)`),
    index("offers_craftsman_idx").on(t.craftsmanProfileId, t.createdAt),
  ],
);

// ---------- Phase 7: chat ----------

/**
 * One conversation per client account and craftsman profile. Started by the client from a
 * craftsman's profile or an accepted offer (job_id remembers the latest linked job).
 */
export const conversations = pgTable(
  "conversations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    clientUserId: uuid("client_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    craftsmanProfileId: uuid("craftsman_profile_id")
      .notNull()
      .references(() => craftsmanProfiles.id, { onDelete: "cascade" }),
    jobId: uuid("job_id").references(() => jobs.id, { onDelete: "set null" }),
    lastMessageAt: timestamp("last_message_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("conversations_pair_unique").on(t.clientUserId, t.craftsmanProfileId),
    index("conversations_craftsman_idx").on(t.craftsmanProfileId, t.lastMessageAt),
    index("conversations_client_idx").on(t.clientUserId, t.lastMessageAt),
  ],
);

export const MESSAGE_KINDS = ["text", "image", "location"] as const;
export type MessageKind = (typeof MESSAGE_KINDS)[number];

/** A chat message: text, an ImageKit photo, or a location pin. read_at is set when the other side opens it. */
export const messages = pgTable(
  "messages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    conversationId: uuid("conversation_id")
      .notNull()
      .references(() => conversations.id, { onDelete: "cascade" }),
    senderUserId: uuid("sender_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    kind: text("kind", { enum: MESSAGE_KINDS }).notNull().default("text"),
    body: text("body"),
    imageFileId: text("image_file_id"),
    imagePath: text("image_path"),
    latitude: doublePrecision("latitude"),
    longitude: doublePrecision("longitude"),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check("messages_kind_check", sql`${t.kind} in ('text', 'image', 'location')`),
    check(
      "messages_kind_fields",
      sql`(${t.kind} = 'text' and ${t.body} is not null and char_length(${t.body}) between 1 and 2000)
        or (${t.kind} = 'image' and ${t.imageFileId} is not null and ${t.imagePath} is not null)
        or (${t.kind} = 'location' and ${t.latitude} between -90 and 90 and ${t.longitude} between -180 and 180)`,
    ),
    index("messages_conversation_idx").on(t.conversationId, t.createdAt),
  ],
);

export type Conversation = typeof conversations.$inferSelect;
export type Message = typeof messages.$inferSelect;

// ---------- Phase 9: verification ----------

/** Certificates a craftsman sent for verification: PRIVATE ImageKit files, only admins open them. At most 5. */
export const craftsmanCertificates = pgTable("craftsman_certificates", {
  id: uuid("id").primaryKey().defaultRandom(),
  profileId: uuid("profile_id")
    .notNull()
    .references(() => craftsmanProfiles.id, { onDelete: "cascade" }),
  fileId: text("file_id").notNull().unique(),
  filePath: text("file_path").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// ---------- Phase 10: safety ----------

/** A user blocked another: neither can chat with the other, and they are hidden from each other. */
export const blocks = pgTable(
  "blocks",
  {
    blockerUserId: uuid("blocker_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    blockedUserId: uuid("blocked_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.blockerUserId, t.blockedUserId] }),
    check("blocks_not_self", sql`${t.blockerUserId} <> ${t.blockedUserId}`),
    index("blocks_blocked_idx").on(t.blockedUserId),
  ],
);

export const REPORT_TARGETS = ["craftsman", "job", "message", "review", "user"] as const;
export type ReportTarget = (typeof REPORT_TARGETS)[number];
export const REPORT_REASONS = ["spam", "fraud", "abuse", "inappropriate", "other"] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

/** A user's report, reviewed later by an admin (Phase 11). */
export const reports = pgTable(
  "reports",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    reporterUserId: uuid("reporter_user_id").references(() => users.id, { onDelete: "set null" }),
    targetType: text("target_type", { enum: REPORT_TARGETS }).notNull(),
    targetId: uuid("target_id").notNull(),
    reason: text("reason", { enum: REPORT_REASONS }).notNull(),
    details: text("details"),
    status: text("status", { enum: ["open", "resolved", "dismissed"] }).notNull().default("open"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check("reports_target_type", sql`${t.targetType} in ('craftsman', 'job', 'message', 'review', 'user')`),
    check("reports_reason", sql`${t.reason} in ('spam', 'fraud', 'abuse', 'inappropriate', 'other')`),
    check("reports_status", sql`${t.status} in ('open', 'resolved', 'dismissed')`),
    check("reports_details_length", sql`${t.details} is null or char_length(${t.details}) between 1 and 500`),
    index("reports_status_idx").on(t.status, t.createdAt),
  ],
);

// ---------- Push notifications ----------

/** Expo push tokens, one row per device. A token moves to whoever signs in on that device. */
export const pushTokens = pgTable(
  "push_tokens",
  {
    token: text("token").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    platform: text("platform", { enum: ["ios", "android"] }).notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check("push_tokens_platform", sql`${t.platform} in ('ios', 'android')`),
    index("push_tokens_user_idx").on(t.userId),
  ],
);

// ---------- Phase 8: reviews ----------

/** The client's review of a completed offer: one per offer, 1–5 stars and optional text. */
export const reviews = pgTable(
  "reviews",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    offerId: uuid("offer_id")
      .notNull()
      .unique()
      .references(() => offers.id, { onDelete: "cascade" }),
    craftsmanProfileId: uuid("craftsman_profile_id")
      .notNull()
      .references(() => craftsmanProfiles.id, { onDelete: "cascade" }),
    /** Null once the client's account is deleted: the review stays, anonymised. */
    clientUserId: uuid("client_user_id").references(() => users.id, { onDelete: "set null" }),
    rating: smallint("rating").notNull(),
    comment: text("comment"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check("reviews_rating_range", sql`${t.rating} between 1 and 5`),
    check("reviews_comment_length", sql`${t.comment} is null or char_length(${t.comment}) between 1 and 1000`),
    index("reviews_craftsman_idx").on(t.craftsmanProfileId, t.createdAt),
  ],
);

export type Review = typeof reviews.$inferSelect;

export const BANNER_LANGUAGES = ["all", "ar", "fr", "en"] as const;
export type BannerLanguage = (typeof BANNER_LANGUAGES)[number];

/**
 * Phase 11: promotional banners on the client home screen, managed in the admin panel. The image is
 * a public ImageKit file under /banners; the link is an https URL or an in-app path ("/search?...").
 */
export const banners = pgTable(
  "banners",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    imageFileId: text("image_file_id").notNull(),
    imagePath: text("image_path").notNull(),
    linkUrl: text("link_url"),
    language: text("language", { enum: BANNER_LANGUAGES }).notNull().default("all"),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull().defaultNow(),
    /** Null = no end date. */
    endsAt: timestamp("ends_at", { withTimezone: true }),
    sortOrder: smallint("sort_order").notNull().default(0),
    active: boolean("active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check("banners_language_check", sql`${t.language} in ('all', 'ar', 'fr', 'en')`),
    check("banners_dates_check", sql`${t.endsAt} is null or ${t.endsAt} > ${t.startsAt}`),
    index("banners_live_idx").on(t.active, t.sortOrder),
  ],
);

export type Banner = typeof banners.$inferSelect;

export type Job = typeof jobs.$inferSelect;
export type Offer = typeof offers.$inferSelect;

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type ClientProfile = typeof clientProfiles.$inferSelect;
export type CraftsmanProfile = typeof craftsmanProfiles.$inferSelect;
export type Craft = typeof crafts.$inferSelect;
export type Commune = typeof communes.$inferSelect;
