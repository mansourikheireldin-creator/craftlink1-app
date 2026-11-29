import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  index,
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

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type ClientProfile = typeof clientProfiles.$inferSelect;
export type CraftsmanProfile = typeof craftsmanProfiles.$inferSelect;
export type Craft = typeof crafts.$inferSelect;
export type Commune = typeof communes.$inferSelect;
