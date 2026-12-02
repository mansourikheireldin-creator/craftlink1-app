CREATE TABLE "job_photos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"job_id" uuid NOT NULL,
	"file_id" text NOT NULL,
	"file_path" text NOT NULL,
	"position" smallint NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "job_photos_file_id_unique" UNIQUE("file_id"),
	CONSTRAINT "job_photos_position_unique" UNIQUE("job_id","position"),
	CONSTRAINT "job_photos_position_range" CHECK ("job_photos"."position" between 0 and 4)
);
--> statement-breakpoint
CREATE TABLE "jobs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"client_user_id" uuid NOT NULL,
	"craft_slug" text NOT NULL,
	"commune_slug" text NOT NULL,
	"description" text NOT NULL,
	"latitude" double precision,
	"longitude" double precision,
	"urgency" text DEFAULT 'normal' NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"offers_closed" boolean DEFAULT false NOT NULL,
	"cancelled_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "jobs_urgency_check" CHECK ("jobs"."urgency" in ('normal', 'urgent')),
	CONSTRAINT "jobs_status_check" CHECK ("jobs"."status" in ('open', 'in_progress', 'completed', 'cancelled')),
	CONSTRAINT "jobs_description_length" CHECK (char_length("jobs"."description") between 10 and 1000),
	CONSTRAINT "jobs_location_pair" CHECK (("jobs"."latitude" is null) = ("jobs"."longitude" is null)),
	CONSTRAINT "jobs_location_range" CHECK ("jobs"."latitude" is null or ("jobs"."latitude" between -90 and 90 and "jobs"."longitude" between -180 and 180)),
	CONSTRAINT "jobs_cancelled_at" CHECK (("jobs"."status" = 'cancelled') = ("jobs"."cancelled_at" is not null))
);
--> statement-breakpoint
CREATE TABLE "offers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"job_id" uuid NOT NULL,
	"craftsman_profile_id" uuid NOT NULL,
	"price_dzd" integer NOT NULL,
	"message" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"accepted_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "offers_job_craftsman_unique" UNIQUE("job_id","craftsman_profile_id"),
	CONSTRAINT "offers_status_check" CHECK ("offers"."status" in ('pending', 'accepted', 'withdrawn', 'declined')),
	CONSTRAINT "offers_price_range" CHECK ("offers"."price_dzd" between 1 and 10000000),
	CONSTRAINT "offers_message_length" CHECK (char_length("offers"."message") between 1 and 500),
	CONSTRAINT "offers_accepted_at" CHECK (("offers"."status" = 'accepted') = ("offers"."accepted_at" is not null))
);
--> statement-breakpoint
ALTER TABLE "job_photos" ADD CONSTRAINT "job_photos_job_id_jobs_id_fk" FOREIGN KEY ("job_id") REFERENCES "public"."jobs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "jobs" ADD CONSTRAINT "jobs_client_user_id_users_id_fk" FOREIGN KEY ("client_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "jobs" ADD CONSTRAINT "jobs_craft_slug_crafts_slug_fk" FOREIGN KEY ("craft_slug") REFERENCES "public"."crafts"("slug") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "jobs" ADD CONSTRAINT "jobs_commune_slug_communes_slug_fk" FOREIGN KEY ("commune_slug") REFERENCES "public"."communes"("slug") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "offers" ADD CONSTRAINT "offers_job_id_jobs_id_fk" FOREIGN KEY ("job_id") REFERENCES "public"."jobs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "offers" ADD CONSTRAINT "offers_craftsman_profile_id_craftsman_profiles_id_fk" FOREIGN KEY ("craftsman_profile_id") REFERENCES "public"."craftsman_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "jobs_match_idx" ON "jobs" USING btree ("status","craft_slug","commune_slug");--> statement-breakpoint
CREATE INDEX "jobs_client_idx" ON "jobs" USING btree ("client_user_id","created_at");--> statement-breakpoint
CREATE INDEX "offers_craftsman_idx" ON "offers" USING btree ("craftsman_profile_id","created_at");