CREATE TABLE "communes" (
	"slug" text PRIMARY KEY NOT NULL,
	"wilaya_code" smallint NOT NULL,
	"name_ar" text NOT NULL,
	"name_fr" text NOT NULL,
	CONSTRAINT "communes_wilaya_name_fr_unique" UNIQUE("wilaya_code","name_fr")
);
--> statement-breakpoint
CREATE TABLE "crafts" (
	"slug" text PRIMARY KEY NOT NULL,
	"name_ar" text NOT NULL,
	"name_fr" text NOT NULL,
	"name_en" text NOT NULL,
	"sort_order" smallint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "craftsman_crafts" (
	"profile_id" uuid NOT NULL,
	"craft_slug" text NOT NULL,
	"is_primary" boolean DEFAULT false NOT NULL,
	"custom_craft_name" text,
	CONSTRAINT "craftsman_crafts_profile_id_craft_slug_pk" PRIMARY KEY("profile_id","craft_slug"),
	CONSTRAINT "craftsman_crafts_custom_name_only_for_other" CHECK (("craftsman_crafts"."craft_slug" = 'other') = ("craftsman_crafts"."custom_craft_name" is not null))
);
--> statement-breakpoint
CREATE TABLE "craftsman_profiles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"first_name" text NOT NULL,
	"last_name" text NOT NULL,
	"birth_date" date NOT NULL,
	"birth_place" text NOT NULL,
	"experience_years" smallint NOT NULL,
	"qualification" text NOT NULL,
	"main_commune_slug" text NOT NULL,
	"available_now" boolean DEFAULT false NOT NULL,
	"bio" text,
	"onboarding_completed_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "craftsman_profiles_user_id_unique" UNIQUE("user_id"),
	CONSTRAINT "craftsman_profiles_experience_range" CHECK ("craftsman_profiles"."experience_years" between 0 and 60),
	CONSTRAINT "craftsman_profiles_qualification_check" CHECK ("craftsman_profiles"."qualification" in ('certificate', 'experience_only')),
	CONSTRAINT "craftsman_profiles_bio_length" CHECK ("craftsman_profiles"."bio" is null or char_length("craftsman_profiles"."bio") <= 300)
);
--> statement-breakpoint
CREATE TABLE "craftsman_service_communes" (
	"profile_id" uuid NOT NULL,
	"commune_slug" text NOT NULL,
	CONSTRAINT "craftsman_service_communes_profile_id_commune_slug_pk" PRIMARY KEY("profile_id","commune_slug")
);
--> statement-breakpoint
CREATE TABLE "craftsman_working_hours" (
	"profile_id" uuid NOT NULL,
	"weekday" smallint NOT NULL,
	"starts_at" time NOT NULL,
	"ends_at" time NOT NULL,
	CONSTRAINT "craftsman_working_hours_profile_id_weekday_pk" PRIMARY KEY("profile_id","weekday"),
	CONSTRAINT "craftsman_working_hours_weekday_range" CHECK ("craftsman_working_hours"."weekday" between 0 and 6),
	CONSTRAINT "craftsman_working_hours_end_after_start" CHECK ("craftsman_working_hours"."ends_at" > "craftsman_working_hours"."starts_at")
);
--> statement-breakpoint
ALTER TABLE "craftsman_crafts" ADD CONSTRAINT "craftsman_crafts_profile_id_craftsman_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."craftsman_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "craftsman_crafts" ADD CONSTRAINT "craftsman_crafts_craft_slug_crafts_slug_fk" FOREIGN KEY ("craft_slug") REFERENCES "public"."crafts"("slug") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "craftsman_profiles" ADD CONSTRAINT "craftsman_profiles_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "craftsman_profiles" ADD CONSTRAINT "craftsman_profiles_main_commune_slug_communes_slug_fk" FOREIGN KEY ("main_commune_slug") REFERENCES "public"."communes"("slug") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "craftsman_service_communes" ADD CONSTRAINT "craftsman_service_communes_profile_id_craftsman_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."craftsman_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "craftsman_service_communes" ADD CONSTRAINT "craftsman_service_communes_commune_slug_communes_slug_fk" FOREIGN KEY ("commune_slug") REFERENCES "public"."communes"("slug") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "craftsman_working_hours" ADD CONSTRAINT "craftsman_working_hours_profile_id_craftsman_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."craftsman_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "craftsman_crafts_one_primary" ON "craftsman_crafts" USING btree ("profile_id") WHERE "craftsman_crafts"."is_primary";--> statement-breakpoint
CREATE INDEX "craftsman_crafts_craft_idx" ON "craftsman_crafts" USING btree ("craft_slug");--> statement-breakpoint
CREATE INDEX "craftsman_profiles_main_commune_idx" ON "craftsman_profiles" USING btree ("main_commune_slug");--> statement-breakpoint
CREATE INDEX "craftsman_service_communes_commune_idx" ON "craftsman_service_communes" USING btree ("commune_slug");